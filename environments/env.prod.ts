import { EnvironmentNative } from './env.types';

const environmentNative: EnvironmentNative = {
  bundleId: 'com.littleworld.littleworldapp',
  scheme: 'littleworld',
  displayName: 'Little World',
  googleCloudProjectNumber: '601387323189',
  googleServiceInfoFileIOS:
    './certs/google/GoogleService-Info-production.plist',
  googleServiceInfoFileAndroid:
    './certs/google/google-services-production.json',
  updatesCertificateFile: './certs/expo-updates/certificate-production.pem',
  appleEnvironment: 'production',
  storeUrls: {
    ios: 'https://apps.apple.com/app/id6751417631',
    android:
      'https://play.google.com/store/apps/details?id=com.littleworld.littleworldapp',
  },
  sentryProject: 'lw-prod-native',
  sentryUrl:
    'https://471ed1aed9372af87fa86d3eb7ee95c7@o4506032071507968.ingest.us.sentry.io/4511607774117888',
};

export default environmentNative;
