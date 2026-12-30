import {
  ComponentProps,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import {
  AppState,
  AppStateStatus,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  View,
} from 'react-native';

import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Text,
} from '@a-little-world/little-world-design-system-native';
import * as Sentry from '@sentry/react-native';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import { useTranslation } from 'react-i18next';

import environmentNative from '@/environments/env';
import { SNOOZE_UPDATE_PROMPTS_ENDPOINT } from '@/src/api';
import { apiFetch } from '@/src/api/helpers';
import { useClientUpdateStore } from '@/src/store/clientUpdateStore';
import {
  checkForUpdate,
  isMobileData,
  restartIntoUpdate,
} from '@/src/utils/otaUpdates';

const { ios, android } = environmentNative.storeUrls;
const STORE_URL = Platform.OS === 'ios' ? ios : android;

const RELOAD_AFTER_BACKGROUND_MS = 5 * 60 * 1000;

const SECONDARY = 'secondary' as ComponentProps<typeof Button>['appearance'];

const fetchSnoozed = () =>
  apiFetch<{ snoozed: boolean | null }>(SNOOZE_UPDATE_PROMPTS_ENDPOINT).then(
    response => response.snoozed,
  );

// an OTA update for this binary comes first; the store only for what OTA can't ship
export default function ClientUpdateDialog() {
  const { t } = useTranslation();
  const { update, snoozed, inCall, setSnoozed } = useClientUpdateStore();
  const updates = Updates.useUpdates();
  const { availableUpdate, downloadedUpdate, isUpdateAvailable } = updates;
  const { isEmbeddedLaunch } = updates.currentlyRunning;
  // the backend also sends rollbacks to embedded launches: nothing to switch to
  const rollbackToRunning =
    isEmbeddedLaunch &&
    availableUpdate?.type === Updates.UpdateInfoType.ROLLBACK;
  // such a rollback stays pending even when a newer update is found
  const isUpdatePending =
    updates.isUpdatePending &&
    (!isEmbeddedLaunch ||
      (!rollbackToRunning &&
        downloadedUpdate?.updateId === availableUpdate?.updateId));
  const onMobileData = isMobileData(Network.useNetworkState().type);
  const [installing, setInstalling] = useState(false);
  // without it, the store prompt would show before a fitting OTA update is found
  const [otaChecked, setOtaChecked] = useState(!Updates.isEnabled);
  const required = update === 'required';

  useEffect(() => {
    if (update && Updates.isEnabled)
      checkForUpdate().then(() => setOtaChecked(true));
  }, [update]);

  // optional OTA updates download in the background, except on mobile data, and apply without asking
  let prompt: 'restart' | 'download' | 'store' | null = null;
  if (isUpdatePending) {
    if (required) prompt = 'restart';
  } else if (isUpdateAvailable) {
    if (!rollbackToRunning && (required || onMobileData)) prompt = 'download';
  } else if (update && otaChecked) prompt = 'store';

  const optionalPromptDue = !required && prompt !== null;

  useEffect(() => {
    if (!optionalPromptDue || snoozed !== null) return;
    fetchSnoozed()
      .then(setSnoozed)
      .catch(() => setSnoozed(false));
  }, [optionalPromptDue, snoozed, setSnoozed]);

  const later = () => {
    setSnoozed(true);
    apiFetch(SNOOZE_UPDATE_PROMPTS_ENDPOINT, { method: 'POST' }).catch(
      () => null,
    );
  };

  const installOtaUpdate = async () => {
    setInstalling(true);
    try {
      if (!isUpdatePending) await Updates.fetchUpdateAsync();
      await restartIntoUpdate();
    } catch (error) {
      Sentry.captureException(error);
    } finally {
      setInstalling(false);
    }
  };

  const backgroundedAt = useRef<number | null>(null);
  const onAppStateChange = useEffectEvent((state: AppStateStatus) => {
    if (state === 'background') {
      backgroundedAt.current = Date.now();
      Notifications.clearLastNotificationResponse();
    }
    if (state !== 'active' || backgroundedAt.current === null) return;
    const backgroundedFor = Date.now() - backgroundedAt.current;
    backgroundedAt.current = null;

    // may have changed on another device or expired
    if (snoozed !== null)
      fetchSnoozed()
        .then(result => {
          // "Later" may have been clicked meanwhile
          if (useClientUpdateStore.getState().snoozed === snoozed)
            setSnoozed(result);
        })
        .catch(() => null);
    const openedByNotification =
      Notifications.getLastNotificationResponse() !== null;
    if (
      isUpdatePending &&
      !openedByNotification &&
      backgroundedFor >= RELOAD_AFTER_BACKGROUND_MS
    )
      installOtaUpdate();
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      onAppStateChange(state),
    );
    return () => subscription.remove();
  }, []);

  if (!prompt) return null;

  const visible = !inCall && (required || snoozed === false);

  const requiredText =
    prompt === 'store'
      ? 'client_update.required_text'
      : 'client_update.required_ota_text';
  const optionalText =
    prompt === 'store'
      ? 'client_update.available_text'
      : 'client_update.mobile_data_text';
  const text = required ? requiredText : optionalText;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={required || installing ? undefined : later}
    >
      <View style={styles.backdrop}>
        <Card>
          <CardHeader>
            {t(
              required
                ? 'client_update.required_title'
                : 'client_update.available_title',
            )}
          </CardHeader>
          <CardContent>
            <Text center>{t(text)}</Text>
          </CardContent>
          <CardFooter>
            {!required && (
              <Button
                appearance={SECONDARY}
                disabled={installing}
                onPress={later}
              >
                <Text>{t('client_update.later')}</Text>
              </Button>
            )}
            <Button
              loading={installing}
              disabled={installing}
              onPress={
                prompt === 'store'
                  ? () => Linking.openURL(STORE_URL)
                  : installOtaUpdate
              }
            >
              <Text>{t('client_update.update')}</Text>
            </Button>
          </CardFooter>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
});
