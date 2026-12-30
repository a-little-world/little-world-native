import { EnvironmentNative } from './env.types';

const environmentNative: EnvironmentNative = {
  bundleId: 'com.littleworld.littleworldapp.beta',
  scheme: 'littleworld-beta',
  displayName: 'Little World (Beta)',
  googleCloudProjectNumber: '601387323189',
  googleServiceInfoFileIOS: './certs/google/GoogleService-Info-staging.plist',
  googleServiceInfoFileAndroid: './certs/google/google-services-staging.json',
  updatesCertificateFile: './certs/expo-updates/certificate-staging.pem',
  appleEnvironment: 'production',
  storeUrls: {
    ios: 'https://beta.itunes.apple.com/v1/app/6787037898',
    android:
      'https://play.google.com/store/apps/details?id=com.littleworld.littleworldapp.beta',
  },
  sentryProject: 'lw-staging-native',
  sentryUrl:
    'https://7e10fe05f019ff371532eacc968a552c@o4506032071507968.ingest.us.sentry.io/4511608020860928',
};

export default environmentNative;
