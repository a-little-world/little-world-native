import {
  createContext,
  ReactNode,
  RefObject,
  useCallback,
  useContext,
  useEffect,
} from 'react';
import { AppState, Linking, Platform } from 'react-native';

import * as Sentry from '@sentry/react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { setStatusBarStyle } from 'expo-status-bar';
import { JSONValue } from 'expo/build/dom/dom.types';
import uuid from 'react-native-uuid';

import type {
  DomCommunicationMessage,
  DomCommunicationMessageFn,
  DomCommunicationResponse,
} from '@/frontend/src';
import { CallAudio } from '@/modules/call-audio';
import { requestIntegrityCheck, syncTokenStateToDom } from '@/src/api/helpers';
import { debugStore, useDebugStore } from '@/src/store/debugStore';
import { domCommunicationStore } from '@/src/store/domCommunicationStore';
import { useNotificationStore } from '@/src/store/notificationStore';
import { appStore } from '@/src/store/store';
import { useWebViewStore } from '@/src/store/webViewStore';
import {
  registerFirebaseDeviceToken,
  unregisterFirebaseDeviceToken,
} from '@/src/utils/firebase-util';
import { syncPushPermissionToDom } from '@/src/utils/notifications';

import { LittleWorldDomRef } from './LittleWorldWebLazy';

// light icons over dark backgrounds; calls are always dark
const systemBars = { darkTheme: false, inCall: false };
const applySystemBarStyle = () => {
  const style = systemBars.darkTheme || systemBars.inCall ? 'light' : 'dark';
  setStatusBarStyle(style);
  if (Platform.OS === 'android') {
    NavigationBar.setStyle(style);
  }
};

export interface DomCommunicationContextType {
  sendToDom: DomCommunicationMessageFn;
  sendToReactNative: DomCommunicationMessageFn;
  domRef: RefObject<LittleWorldDomRef | null>;
}

const DomCommunicationContext =
  createContext<DomCommunicationContextType | null>(null);

export function useDomCommunicationContext() {
  const context = useContext(DomCommunicationContext);
  if (!context)
    throw new Error(
      'useDomCommunicationContext must be used within a DomCommunicationProvider',
    );
  return context;
}

interface DomCommunicationProviderProps {
  children: ReactNode;
}

const REQUEST_TIMEOUT = 10000;

let activeSince = Date.now();
AppState.addEventListener('change', state => {
  if (state === 'active') activeSince = Date.now();
});

// timers and webview freeze while backgrounded (incl. android system dialogs): only count foreground time
export function setForegroundTimeout(callback: () => void, ms: number) {
  let timer: ReturnType<typeof setTimeout>;
  const start = () => {
    const startedAt = Date.now();
    timer = setTimeout(() => {
      const now = Date.now();
      if (
        AppState.currentState !== 'active' ||
        now - activeSince < ms ||
        now - startedAt > ms * 2
      ) {
        start();
        return;
      }
      callback();
    }, ms);
  };
  start();
  return () => clearTimeout(timer);
}

// module-level: waiters can outlive their provider (android activity recreated in same js runtime)
const domRef: RefObject<LittleWorldDomRef | null> = { current: null };
const pendingRequests = new Map<
  string,
  {
    resolve: (value: DomCommunicationResponse) => void;
    reject: (reason: any) => void;
    message: JSONValue;
  }
>();

function waitForWebViewReady() {
  return new Promise<void>(resolve => {
    const unsubscribe = useWebViewStore.subscribe(({ ready }) => {
      if (!ready) return;
      unsubscribe();
      resolve();
    });
  });
}

export function DomCommunicationProvider({
  children,
}: DomCommunicationProviderProps) {
  const sendToDom: DomCommunicationMessageFn = useCallback(
    async (message: DomCommunicationMessage) => {
      if (!useWebViewStore.getState().ready) {
        await waitForWebViewReady();
      }
      const handler = domRef.current?.sendMessageToDom;
      // should never happen: only if the webview unmounted without remounting
      // or the page sent WEBVIEW_READY before registering its imperative handle
      if (!handler) {
        console.warn('DOM bridge handler missing', message.action);
        Sentry.captureMessage('DOM bridge handler missing', {
          level: 'error',
          tags: { action: message.action },
        });
        return { ok: false, error: 'DomCommunicationCore DOM not ready' };
      }

      // Create a promise that will be resolved when the response comes via callback
      const requestId = uuid.v4();
      const messageWithId: JSONValue = { ...message, requestId } as JSONValue;
      const responsePromise = new Promise<DomCommunicationResponse>(
        (resolve, reject) => {
          message.requestId = requestId;

          // Store the promise resolvers
          pendingRequests.set(requestId, {
            resolve,
            reject,
            message: messageWithId,
          });

          setForegroundTimeout(() => {
            if (!pendingRequests.has(requestId)) return;
            const error = new Error(
              `DOM bridge response timeout: ${message.action}`,
            );
            console.warn(error.message, requestId);
            // payload omitted: may contain tokens
            Sentry.captureException(error, {
              tags: { action: message.action },
              extra: { requestId },
            });
            pendingRequests.delete(requestId);
            reject(error);
          }, REQUEST_TIMEOUT);
        },
      );
      handler(messageWithId);

      // Wait for the response to come via the callback
      return responsePromise;
    },
    [],
  );
  domCommunicationStore.set({ sendToDom });

  const sendToReactNative: DomCommunicationMessageFn = useCallback(
    async (message: DomCommunicationMessage) => {
      const { action, payload } = message;
      switch (action) {
        case 'GET_INTEGRITY_TOKEN': {
          const integrityData = await requestIntegrityCheck();
          return {
            ok: true,
            data: {
              ...integrityData,
            },
          };
        }
        case 'REGISTER_DEVICE_PUSH_TOKEN': {
          try {
            await registerFirebaseDeviceToken();
          } catch (error) {
            return { ok: false, error: String(error) };
          }
          return {
            ok: true,
          };
        }
        case 'OPEN_NOTIFICATION_SETTINGS': {
          await Linking.openSettings();
          return { ok: true };
        }
        case 'UNREGISTER_DEVICE_PUSH_TOKEN': {
          await unregisterFirebaseDeviceToken();

          return {
            ok: true,
          };
        }
        case 'CALL_STATE_CHANGED': {
          systemBars.inCall = payload.inCall;
          applySystemBarStyle();
          if (payload.inCall) {
            await CallAudio.start();
          } else {
            await CallAudio.stop();
          }
          return { ok: true };
        }
        case 'GET_AUDIO_STATE': {
          const state = await CallAudio.getAudioState();
          return { ok: true, data: state };
        }
        case 'WEBVIEW_READY': {
          useWebViewStore.setState({ ready: true });
          // new page (reload, remount, killed renderer): anything still pending never reached it
          pendingRequests.forEach(({ message: pending }) =>
            domRef.current?.sendMessageToDom(pending),
          );
          // Sync debug config — also handles WebView reloads where `ready` was already true
          const { debugEnabled, backendUrlOverride } = debugStore.get();
          await sendToDom({
            action: 'SET_DEBUG_CONFIG',
            payload: { debugEnabled, backendUrlOverride },
          }).catch(error =>
            console.warn('SET_DEBUG_CONFIG failed during handshake', error),
          );

          await syncTokenStateToDom();
          await syncPushPermissionToDom();

          await sendToDom({
            action: 'NATIVE_READY',
            payload: {},
          });
          return { ok: true };
        }
        case 'RESPONSE': {
          const requestId = message.requestId;

          const pendingRequest = pendingRequests.get(requestId);

          if (pendingRequest) {
            pendingRequest.resolve(payload);
            pendingRequests.delete(requestId);

            return payload;
          } else {
            console.warn('Received delayed dom response', requestId);
            Sentry.captureMessage('DOM bridge delayed response', {
              level: 'warning',
              extra: { requestId },
            });
            return {
              ok: false,
              error: 'Could not find pending request for message',
              message,
            };
          }
        }
        case 'SET_USER': {
          const user = payload.id ? { id: payload.id } : null;
          Sentry.setUser(user);
          appStore.set({ user });
          return { ok: true };
        }
        case 'SET_THEME': {
          systemBars.darkTheme = message.payload.mode === 'dark';
          applySystemBarStyle();
          return { ok: true };
        }
        case 'CONSOLE_LOG': {
          console.log(
            'console log from frontend',
            message.payload.message,
            ...(message.payload.params ?? []),
          );
          return { ok: true };
        }
        case 'LOG_ERROR': {
          if (debugStore.get().debugEnabled) {
            debugStore.get().addReactError({
              source: 'frontend',
              message: message.payload.message,
              stack: message.payload.stack,
            });
          }
          return { ok: true };
        }
        default: {
          return {
            ok: false,
            error: `Unhandled native DomCommunicationMessage: ${action}`,
          };
        }
      }
    },
    [sendToDom],
  );

  // ── Sync debug config to frontend ────────────────────────────────────────
  const { ready } = useWebViewStore();

  useEffect(() => {
    if (!ready) return;

    const syncDebugConfig = async (
      debugEnabled: boolean,
      backendUrlOverride: string | null,
    ) => {
      await sendToDom({
        action: 'SET_DEBUG_CONFIG',
        payload: { debugEnabled, backendUrlOverride },
      }).catch(error => console.warn('SET_DEBUG_CONFIG failed', error));
    };

    // Subscribe to future changes
    return useDebugStore.subscribe((state, prev) => {
      if (
        state.debugEnabled !== prev.debugEnabled ||
        state.backendUrlOverride !== prev.backendUrlOverride
      ) {
        syncDebugConfig(state.debugEnabled, state.backendUrlOverride);
      }
    });
  }, [ready, sendToDom]);

  useEffect(() => {
    if (!ready) return;
    return useNotificationStore.subscribe((state, prev) => {
      if (
        state.permissionSet !== prev.permissionSet ||
        state.granted !== prev.granted ||
        state.canAskAgain !== prev.canAskAgain
      ) {
        syncPushPermissionToDom();
      }
    });
  }, [ready]);

  const contextValue: DomCommunicationContextType = {
    sendToDom,
    sendToReactNative,
    domRef,
  };

  return (
    <DomCommunicationContext.Provider value={contextValue}>
      {children}
    </DomCommunicationContext.Provider>
  );
}
