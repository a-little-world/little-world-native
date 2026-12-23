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
import * as Updates from 'expo-updates';
import { useTranslation } from 'react-i18next';

import environmentNative from '@/environments/env';
import { SNOOZE_UPDATE_PROMPTS_ENDPOINT } from '@/src/api';
import { apiFetch } from '@/src/api/helpers';
import { useClientUpdateStore } from '@/src/store/clientUpdateStore';
import { checkForUpdate, isMobileData } from '@/src/utils/otaUpdates';

const { ios, android } = environmentNative.storeUrls;
const STORE_URL = Platform.OS === 'ios' ? ios : android;

const RELOAD_AFTER_BACKGROUND_MS = 30 * 60 * 1000;
const NOTIFICATION_TAP_WAIT_MS = 1000;

const SECONDARY = 'secondary' as ComponentProps<typeof Button>['appearance'];

// an OTA update for this binary comes first; the store only for what OTA can't ship
export default function ClientUpdateDialog() {
  const { t } = useTranslation();
  const { update, snoozed, inCall, setSnoozed } = useClientUpdateStore();
  const { isUpdateAvailable, isUpdatePending } = Updates.useUpdates();
  const onMobileData = isMobileData(Network.useNetworkState().type);
  const [installing, setInstalling] = useState(false);
  // without it, the store prompt would show before a fitting OTA update is found
  const [otaChecked, setOtaChecked] = useState(!Updates.isEnabled);
  const required = update === 'required';

  useEffect(() => {
    if (update && Updates.isEnabled)
      checkForUpdate().then(() => setOtaChecked(true));
  }, [update]);

  // optional OTA updates download in the background, except on mobile data
  let prompt: 'restart' | 'download' | 'store' | null = null;
  if (isUpdatePending) prompt = 'restart';
  else if (isUpdateAvailable) {
    if (required || onMobileData) prompt = 'download';
  } else if (update && otaChecked) prompt = 'store';

  const optionalPromptDue = !required && prompt !== null;

  useEffect(() => {
    if (!optionalPromptDue || snoozed !== null) return;
    apiFetch<{ snoozed: boolean }>(SNOOZE_UPDATE_PROMPTS_ENDPOINT)
      .then(response => setSnoozed(response.snoozed))
      .catch(() => setSnoozed(false));
  }, [optionalPromptDue, snoozed, setSnoozed]);

  const visible =
    !inCall &&
    (required ? prompt !== null : optionalPromptDue && snoozed === false);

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
      await Updates.reloadAsync();
    } catch (error) {
      Sentry.captureException(error);
      setInstalling(false);
    }
  };

  const reloadUnlessNotificationTapped = () => {
    const { inCall: joinedCall, notificationTappedAt } =
      useClientUpdateStore.getState();
    const tapped = Date.now() - notificationTappedAt < 5000;
    if (!joinedCall && !tapped) installOtaUpdate();
  };

  const backgroundedAt = useRef<number | null>(null);
  const onAppStateChange = useEffectEvent((state: AppStateStatus) => {
    if (state === 'background') backgroundedAt.current = Date.now();
    if (state !== 'active' || backgroundedAt.current === null) return;
    const backgroundedFor = Date.now() - backgroundedAt.current;
    backgroundedAt.current = null;

    // may have expired
    if (snoozed)
      apiFetch<{ snoozed: boolean }>(SNOOZE_UPDATE_PROMPTS_ENDPOINT)
        .then(response => setSnoozed(response.snoozed))
        .catch(() => null);
    // a reload would lose the page a tapped notification opens; the tap may arrive late
    if (isUpdatePending && backgroundedFor >= RELOAD_AFTER_BACKGROUND_MS)
      setTimeout(reloadUnlessNotificationTapped, NOTIFICATION_TAP_WAIT_MS);
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state =>
      onAppStateChange(state),
    );
    return () => subscription.remove();
  }, []);

  const text = required
    ? 'client_update.required_text'
    : {
        restart: 'client_update.ready_text',
        download: 'client_update.mobile_data_text',
        store: 'client_update.available_text',
      }[prompt ?? 'store'];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={required ? undefined : later}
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
              <Button appearance={SECONDARY} onPress={later}>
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
