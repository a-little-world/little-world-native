import { Platform } from 'react-native';

import {
  AndroidImportance,
  AndroidNotificationVisibility,
  getPermissionsAsync,
  NotificationChannelInput,
  NotificationPermissionsStatus,
  PermissionStatus,
  requestPermissionsAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import i18next from 'i18next';

import { domCommunicationStore } from '@/src/store/domCommunicationStore';
import { useNotificationStore } from '@/src/store/notificationStore';

export const NOTIFICATION_CHANNELS: Record<
  string,
  Omit<NotificationChannelInput, 'name'>
> = {
  conversations: {
    importance: AndroidImportance.HIGH,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  },
  reminders: {
    importance: AndroidImportance.HIGH,
  },
  announcements: {
    importance: AndroidImportance.DEFAULT,
  },
};

export async function setUpNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  await Promise.all(
    Object.entries(NOTIFICATION_CHANNELS).map(([id, channelInput]) =>
      setNotificationChannelAsync(id, {
        // eslint-disable-next-line import/no-named-as-default-member -- i18next's named exports are unbound; only the default instance is safe to call
        name: i18next.t(`notification_channel.${id}`),
        ...channelInput,
      }),
    ),
  );
}

function storePermissions({
  status,
  granted,
  canAskAgain,
}: NotificationPermissionsStatus): boolean {
  useNotificationStore.setState({
    permissionSet: status !== PermissionStatus.UNDETERMINED,
    granted,
    canAskAgain,
  });
  return granted;
}

export async function refreshNotificationPermission(): Promise<void> {
  storePermissions(await getPermissionsAsync());
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted || !current.canAskAgain) {
    return storePermissions(current);
  }
  return storePermissions(await requestPermissionsAsync());
}

export function syncPushPermissionToDom(): void {
  domCommunicationStore
    .get()
    .sendToDom?.({
      action: 'PUSH_PERMISSION_CHANGED',
      payload: useNotificationStore.getState(),
    })
    .catch(error => console.warn('PUSH_PERMISSION_CHANGED failed', error));
}
