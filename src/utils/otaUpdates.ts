import { AppState } from 'react-native';

import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';

let download: Promise<void> | null = null;

async function checkAndDownload() {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync();
  } catch (error) {
    // mostly offline devices
    Sentry.addBreadcrumb({
      category: 'updates',
      level: 'warning',
      message: `OTA update check failed: ${error}`,
    });
  }
}

// one at a time; callers during a download wait for it
export function downloadAvailableUpdate() {
  download ??= checkAndDownload().finally(() => {
    download = null;
  });
  return download;
}

// expo-updates checks on launch only; downloaded updates apply at the next cold start
export function downloadUpdatesOnResume() {
  if (__DEV__ || !Updates.isEnabled) return;
  AppState.addEventListener('change', state => {
    if (state === 'active') downloadAvailableUpdate();
  });
}
