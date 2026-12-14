import * as Device from 'expo-device';
import { create } from 'zustand';

import type { PushPermission } from '@/frontend/src';

export const useNotificationStore = create<PushPermission>(() => ({
  supported: Device.isDevice,
  permissionSet: false,
  granted: false,
  canAskAgain: true,
}));
