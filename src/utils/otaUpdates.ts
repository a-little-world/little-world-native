import { AppState } from 'react-native';

import * as Sentry from '@sentry/react-native';
import * as Network from 'expo-network';
import * as Updates from 'expo-updates';

import * as SecureStore from '@/src/helpers/secureStore';
import { useClientUpdateStore } from '@/src/store/clientUpdateStore';
import { domCommunicationStore } from '@/src/store/domCommunicationStore';
import { useWebViewStore } from '@/src/store/webViewStore';

const PATH_BEFORE_RESTART_KEY = 'path_before_restart';

let running: Promise<void> | null = null;

export const isMobileData = (type?: Network.NetworkStateType) =>
  type === Network.NetworkStateType.CELLULAR;

async function checkAndDownload(allowMobileData: boolean) {
  try {
    const { isAvailable, isRollBackToEmbedded } =
      await Updates.checkForUpdateAsync();
    if (!isAvailable && !isRollBackToEmbedded) return;
    const { type } = await Network.getNetworkStateAsync();
    // a rollback is only a small directive
    if (isMobileData(type) && !allowMobileData && !isRollBackToEmbedded) return;
    await Updates.fetchUpdateAsync();
  } catch (error) {
    // mostly offline devices
    Sentry.addBreadcrumb({
      category: 'updates',
      level: 'warning',
      message: `OTA update check failed: ${error}`,
    });
  }
}

// one at a time; callers during a run wait for it
function runOnce(allowMobileData: boolean) {
  running ??= checkAndDownload(allowMobileData).finally(() => {
    running = null;
  });
  return running;
}

// on mobile data this only checks: the update prompt offers the download
export const checkForUpdate = () => runOnce(false);
export async function downloadAvailableUpdate() {
  // a running background check may have skipped the download
  await running;
  return runOnce(true);
}

async function getCurrentPath(): Promise<string | undefined> {
  // sendToDom would wait for a crashed webview
  if (!useWebViewStore.getState().ready) return undefined;
  const response = await domCommunicationStore
    .get()
    .sendToDom?.({ action: 'GET_CURRENT_PATH', payload: {} });
  return response?.ok ? response.data.path : undefined;
}

// the webview would start on the home page
export async function restartIntoUpdate() {
  // reloadAsync waits for a running check or download, a call may start meanwhile
  await running;
  if (useClientUpdateStore.getState().inCall) return;
  try {
    const path = await getCurrentPath();
    if (path) await SecureStore.setItemAsync(PATH_BEFORE_RESTART_KEY, path);
  } catch (error) {
    // the update matters more than the page
    Sentry.captureException(error);
  }
  try {
    await Updates.reloadAsync();
  } catch (error) {
    await takePathBeforeRestart().catch(() => null);
    throw error;
  }
}

export async function takePathBeforeRestart() {
  const path = await SecureStore.getItemAsync(PATH_BEFORE_RESTART_KEY);
  if (path) await SecureStore.deleteItemAsync(PATH_BEFORE_RESTART_KEY);
  return path;
}

// a set, as backend workers may alternate between old and new for a minute
const knownUpdateIds = new Set([Updates.updateId]);

export async function reportLatestUpdate(updateId: string | null) {
  if (__DEV__ || !Updates.isEnabled) return;
  if (!updateId || knownUpdateIds.has(updateId)) return;
  knownUpdateIds.add(updateId);
  // a running check may predate this update
  await running;
  checkForUpdate();
}

// downloaded updates apply at the next cold start or from the update prompt
export function checkForUpdatesInBackground() {
  if (__DEV__ || !Updates.isEnabled) return;
  checkForUpdate();
  AppState.addEventListener('change', state => {
    if (state === 'active') checkForUpdate();
  });
  // also fires on signal changes, so only act on joining wifi
  let lastNetworkType: Network.NetworkStateType | undefined;
  Network.addNetworkStateListener(({ type }) => {
    if (type === Network.NetworkStateType.WIFI && lastNetworkType !== type)
      checkForUpdate();
    lastNetworkType = type;
  });
}
