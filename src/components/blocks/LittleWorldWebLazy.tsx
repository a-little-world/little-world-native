'use dom';

// must run before livekit and the frontend load
import '@/src/utils/webViewPolyfills';

import React, { lazy, Ref, useCallback, useEffect, useRef } from 'react';

import * as Sentry from '@sentry/react';
import { JSONValue } from 'expo/build/dom/dom.types';
import { DOMImperativeFactory, useDOMImperativeHandle } from 'expo/dom';

import environmentNative from '@/environments/env';
import type {
  DomCommunicationMessage,
  DomCommunicationMessageFn,
  LittleWorldWebNativeProps,
} from '@/frontend/src';
import { apiFetch, refreshAccessTokens, updateTokens } from '@/src/api/helpers';
import {
  injectCalModalSafeAreaFix,
  injectDomStyleOverrides,
} from '@/src/utils/domStyleOverride';

export interface LittleWorldDomRef extends DOMImperativeFactory {
  sendMessageToDom: (...args: JSONValue[]) => void;
}

export interface WebViewSentryConfig {
  release: string;
  dist: string;
  updateId: string | null;
}

function initSentry(
  { updateId, ...releaseOptions }: WebViewSentryConfig,
  getInstallId: () => Promise<string>,
) {
  if (!environmentNative.sentryUrl || Sentry.getClient()) return;
  Sentry.init({
    dsn: environmentNative.sentryUrl,
    ...releaseOptions,
    sendDefaultPii: false,
    // native replays mask the webview
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    // release health sessions are tracked by the native sdk
    integrations: defaults => [
      ...defaults.filter(({ name }) => name !== 'BrowserSession'),
      Sentry.replayIntegration(),
    ],
    initialScope: {
      tags: {
        source: 'webview',
        // same tag as the native sdk
        ...(updateId && { 'expo.updates.update_id': updateId }),
      },
    },
  });
  getInstallId().then(id => Sentry.setTag('install_id', id));
  // pre-boot forwarding (webViewErrors.ts) would report everything twice
  (
    window as { __lwStopErrorForwarding?: () => void }
  ).__lwStopErrorForwarding?.();
}

const LittleWorldWebNative = lazy(() => {
  // SSR (Expo Router static generation) must not evaluate the frontend bundle —
  // "use dom" components are client-only and react-dom/server would fail on hooks.
  // if (typeof window === "undefined") {
  //   return Promise.resolve({ default: () => null });
  // }
  return import('@/frontend/src').then(m => ({
    default: m.LittleWorldWebNative,
  }));
});

/*
  IMPORTANT: 
  - All functions passed to this webview are async, even if they the "original" function is not.
  - functions created inside this component are bundled and isolated from the rest of the native app:
      const fetcher = () => apiFetch will use an isolated version of apiFetch that has its own context, tokens, etc.
*/
export default function LittleWorldWebLazy({
  ref,
  ...props
}: {
  ref: Ref<LittleWorldDomRef>;
  sendToReactNative: DomCommunicationMessageFn;
  apiFetchNative: typeof apiFetch;
  refreshAccessToken: typeof refreshAccessTokens;
  getAccessToken: () => Promise<string | undefined>;
  setAccessTokens: typeof updateTokens;
  getInstallId: () => Promise<string>;
  hasStoredToken: boolean;
  safeTop: number;
  safeBottom: number;
  safeLeft: number;
  safeRight: number;
  sentry: WebViewSentryConfig;
  sentryUserId: string | null;
  onCrash: () => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}) {
  // during render: children's effects run before ours
  initSentry(props.sentry, props.getInstallId);

  useEffect(() => {
    Sentry.setUser(props.sentryUserId ? { id: props.sentryUserId } : null);
  }, [props.sentryUserId]);

  const domReceiveHandlerRef = useRef<DomCommunicationMessageFn | null>(null);

  // Allow inner component to override how actions are handled
  const registerReceiveHandler = useCallback(
    (handler: DomCommunicationMessageFn) => {
      domReceiveHandlerRef.current = handler;
    },
    [],
  );

  // Inject CSS to override #root display property
  useEffect(() => {
    const cleanupRoot = injectDomStyleOverrides();
    const cleanupCalModal = injectCalModalSafeAreaFix();

    return () => {
      cleanupRoot();
      cleanupCalModal();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--safe-top', `${props.safeTop}px`);
    root.setProperty('--safe-bottom', `${props.safeBottom}px`);
    root.setProperty('--safe-left', `${props.safeLeft}px`);
    root.setProperty('--safe-right', `${props.safeRight}px`);
  }, [props.safeTop, props.safeBottom, props.safeLeft, props.safeRight]);

  useDOMImperativeHandle<LittleWorldDomRef>(ref, () => ({
    sendMessageToDom: (...args: JSONValue[]) => {
      if (
        args.length !== 1 ||
        args[0] === null ||
        typeof args[0] !== 'object'
      ) {
        console.log('useDOMImperativeHandle args', args);
        return;
      }

      const handler = domReceiveHandlerRef.current;
      if (!handler) {
        // unfortunately errors thrown here cannot be caught in native since they occur in the webview,
        // so we just return here and let the requests timeout
        return;
      }
      const message = args[0] as DomCommunicationMessage;
      handler(message);
    },
  }));

  const LW = LittleWorldWebNative as React.ComponentType<
    LittleWorldWebNativeProps & { dom?: import('expo/dom').DOMProps }
  >;

  return (
    // native shows the crash screen
    <Sentry.ErrorBoundary onError={() => props.onCrash()}>
      <LW
        sendMessageToReactNative={props.sendToReactNative}
        registerReceiveHandler={registerReceiveHandler}
        apiFetchNative={props.apiFetchNative}
        getAccessToken={props.getAccessToken}
        setAccessTokens={props.setAccessTokens}
        getInstallId={props.getInstallId}
        hasStoredToken={props.hasStoredToken}
      />
    </Sentry.ErrorBoundary>
  );
}
