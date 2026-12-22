import { ComponentProps, useEffect, useState } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Text,
} from '@a-little-world/little-world-design-system-native';
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useTranslation } from 'react-i18next';

import { SNOOZE_UPDATE_PROMPTS_ENDPOINT } from '@/src/api';
import { apiFetch } from '@/src/api/helpers';
import { useClientUpdateStore } from '@/src/store/clientUpdateStore';
import { downloadAvailableUpdate } from '@/src/utils/otaUpdates';

const STORE_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/app/id6751417631'
    : `https://play.google.com/store/apps/details?id=${Constants.expoConfig?.android?.package}`;

const SECONDARY = 'secondary' as ComponentProps<typeof Button>['appearance'];

// an OTA update for this binary comes first; the store only for what OTA can't ship
export default function ClientUpdateDialog() {
  const { t } = useTranslation();
  const { update, dismissed, inCall, dismiss } = useClientUpdateStore();
  const { isUpdateAvailable, isUpdatePending } = Updates.useUpdates();
  const [installing, setInstalling] = useState(false);
  // asked only once a prompt is due: 'later' on any of the user's devices
  const [snoozed, setSnoozed] = useState<boolean | null>(null);
  // without it, the store prompt would show before a fitting OTA update is found
  const [otaChecked, setOtaChecked] = useState(!Updates.isEnabled);
  const required = update === 'required';
  const otaUpdate = isUpdateAvailable || isUpdatePending;

  useEffect(() => {
    if (update && Updates.isEnabled)
      downloadAvailableUpdate().then(() => setOtaChecked(true));
  }, [update]);

  const optionalPromptDue =
    !required && !dismissed && (otaUpdate || update === 'available');

  useEffect(() => {
    if (!optionalPromptDue || snoozed !== null) return;
    apiFetch<{ snoozed: boolean }>(SNOOZE_UPDATE_PROMPTS_ENDPOINT)
      .then(response => setSnoozed(response.snoozed))
      .catch(() => setSnoozed(false));
  }, [optionalPromptDue, snoozed]);

  const prompted =
    (otaUpdate || otaChecked) &&
    (required || (optionalPromptDue && snoozed === false));
  const visible = prompted && !inCall;

  const later = () => {
    dismiss();
    // still dismissed for this session if it fails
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

  let text = 'client_update.available_text';
  if (required) text = 'client_update.required_text';
  else if (otaUpdate) text = 'client_update.ready_text';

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
                otaUpdate ? installOtaUpdate : () => Linking.openURL(STORE_URL)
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
