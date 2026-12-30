export interface EnvironmentNative {
  bundleId: string;
  scheme: string;
  displayName: string;
  googleCloudProjectNumber: string;
  googleServiceInfoFileIOS: string;
  googleServiceInfoFileAndroid: string;
  updatesCertificateFile?: string;
  appleEnvironment: 'development' | 'production';
  storeUrls: { ios: string; android: string };
  sentryProject?: string;
  sentryUrl?: string;
  integrityBypassToken?: string;
}
