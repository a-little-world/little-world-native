import { ComponentProps } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Text,
} from '@a-little-world/little-world-design-system-native';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';

import { useClientUpdateStore } from '@/src/store/clientUpdateStore';

const STORE_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/app/id6751417631'
    : `https://play.google.com/store/apps/details?id=${Constants.expoConfig?.android?.package}`;

const SECONDARY = 'secondary' as ComponentProps<typeof Button>['appearance'];

export default function ClientUpdateDialog() {
  const { t } = useTranslation();
  const { update, dismissed, inCall, dismiss } = useClientUpdateStore();
  const required = update === 'required';
  const visible = Boolean(update) && !inCall && (required || !dismissed);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={required ? undefined : dismiss}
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
            <Text center>
              {t(
                required
                  ? 'client_update.required_text'
                  : 'client_update.available_text',
              )}
            </Text>
          </CardContent>
          <CardFooter>
            {!required && (
              <Button appearance={SECONDARY} onPress={dismiss}>
                <Text>{t('client_update.later')}</Text>
              </Button>
            )}
            <Button onPress={() => Linking.openURL(STORE_URL)}>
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
