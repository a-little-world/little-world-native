import { ConfigContext, ExpoConfig } from 'expo/config';

import 'tsx';

// Enable import of TypeScript files
import { environment } from './environment';
import environmentNative, { SENTRY_ORG } from './environments/env';
import withWebViewSourceMaps from './plugins/withWebViewSourceMaps';

const APP_VERSION = '1.7.1'; // x-release-please-version
const [APP_MAJOR, APP_MINOR, APP_PATCH] = APP_VERSION.split('.').map(Number);

// The build number (CFBundleVersion / versionCode) is just a monotonic "which upload" counter.
// Staging/beta dispatches inject a unique EAS_BUILD_NUMBER (the CI run number) at build time so
// repeated betas at the same marketing version don't collide in TestFlight / Play. Unset for
// prod/dev builds, which derive it from the semver (prod ships each version once).
const IOS_BUILD_NUMBER = process.env.EAS_BUILD_NUMBER || APP_VERSION;
const ANDROID_VERSION_CODE = process.env.EAS_BUILD_NUMBER
  ? Number(process.env.EAS_BUILD_NUMBER)
  : APP_MAJOR * 10000 + APP_MINOR * 100 + APP_PATCH;

const appConfig = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: environmentNative.displayName,
  slug: 'little-world-app',
  scheme: environmentNative.scheme,
  version: APP_VERSION,
  orientation: 'default',
  icon: './src/assets/images/logo-image.png',
  userInterfaceStyle: 'automatic',
  owner: 'little-world',
  ios: {
    buildNumber: IOS_BUILD_NUMBER,
    supportsTablet: true,
    backgroundColor: '#ffffff',
    bitcode: false,
    bundleIdentifier: environmentNative.bundleId,
    appleTeamId: '3Z662F5MW8',
    googleServicesFile: environmentNative.googleServiceInfoFileIOS,
    icon: './assets/images/icons/app.icon',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        'Allow camera usage to participate in group video calls',
      NSMicrophoneUsageDescription:
        'Allow microphone usage to participate in group calls',
      UIBackgroundModes: ['remote-notification', 'fetch'],
    },
    entitlements: {
      'aps-environment': environmentNative.appleEnvironment,
      'com.apple.developer.devicecheck.appattest-environment':
        environmentNative.appleEnvironment,
    },
  },
  android: {
    package: environmentNative.bundleId,
    versionCode: ANDROID_VERSION_CODE,
    googleServicesFile: environmentNative.googleServiceInfoFileAndroid,
    icon: './assets/images/icons/Android_Icon.png',
    adaptiveIcon: {
      foregroundImage: './assets/images/icons/Android_Icon_Foreground.png',
      monochromeImage: './assets/images/icons/Android_Icon_Monochrome.png',
      backgroundColor: '#ffffff',
    },
    permissions: [
      'android.permission.ACCESS_NETWORK_STATE',
      'android.permission.CAMERA',
      'android.permission.INTERNET',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.RECORD_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WAKE_LOCK',
      'android.permission.BLUETOOTH',
    ],
    allowBackup: true,
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './src/assets/images/favicon.png',
  },
  plugins: [
    [
      'expo-build-properties',
      {
        ios: {
          // webview css :has()
          deploymentTarget: '16.4',
          useFrameworks: 'static',
          forceStaticLinking: ['RNFBApp', 'RNFBMessaging'],
          // iOS 27 SDK requires the UIKit scene life cycle
          enableSceneSupport: true,
        },
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // no R8 mapping upload to sentry, keep java stack traces readable
          extraProguardRules: '-dontobfuscate',
        },
      },
    ],
    'expo-router',
    ['expo-navigation-bar', { style: 'dark' }],
    'expo-font',
    [
      'expo-secure-store',
      {
        configureAndroidBackup: true,
        faceIDPermission:
          'Allow $(PRODUCT_NAME) to access your Face ID biometric data.',
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './src/assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/icons/Android_Notification_Icon.png',
      },
    ],
    ...(environmentNative.sentryProject
      ? [
          [
            '@sentry/react-native/expo',
            {
              project: environmentNative.sentryProject,
              organization: SENTRY_ORG,
            },
          ] satisfies NonNullable<ExpoConfig['plugins']>[number],
        ]
      : []),
    ['@react-native-firebase/app', { ios: { disableSPM: true } }],
    '@react-native-firebase/messaging',
  ],
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    // off in test builds (build-application.yml): they would load the js published from main
    enabled: process.env.OTA_UPDATES_DISABLED !== 'true',
    url: `${environment.backendUrl}/api/updates/manifest`,
    // checked from js (src/utils/otaUpdates.ts) so downloads can wait for wifi
    checkAutomatically: 'NEVER',
    codeSigningCertificate: './certs/expo-updates/certificate.pem',
    codeSigningMetadata: { keyid: 'main', alg: 'rsa-v1_5-sha256' },
  },
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {
      origin: false,
    },
    eas: {
      projectId: 'd114c1e1-3b95-463a-b8d4-c24ca29f1d05',
    },
  },
});

// function plugins don't fit ExpoConfig's `plugins` typing
export default (context: ConfigContext): ExpoConfig => {
  const config = appConfig(context);
  return environmentNative.sentryProject
    ? withWebViewSourceMaps(config, {
        project: environmentNative.sentryProject,
        organization: SENTRY_ORG,
      })
    : config;
};
