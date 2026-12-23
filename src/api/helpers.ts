import { Platform } from 'react-native';

import * as AppIntegrity from '@expo/app-integrity';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { mutate } from 'swr';

import { environment } from '@/environment';
import environmentNative from '@/environments/env';
import type {
  IntegrityCheck,
  IntegrityCheckAndroid,
  IntegrityCheckIOS,
  IntegrityCheckRequestData,
  IntegrityCheckRequestDataAndroid,
  IntegrityCheckRequestDataIOS,
  IntegrityCheckRequestDataWeb,
  SerializedFormDataEntry,
} from '@/frontend/src';

import { IS_AUTHENTICATED_ENDPOINT } from '.';
import { API_FIELDS } from '../constants';
import { Cookies } from '../constants/CookieMock';
import * as SecureStore from '../helpers/secureStore';
import { authStore, useAuthStore } from '../store/authStore';
import { useClientUpdateStore } from '../store/clientUpdateStore';
import {
  debugStore,
  getEffectiveBackendUrl,
  NetworkRequest,
  useDebugStore,
} from '../store/debugStore';
import { domCommunicationStore } from '../store/domCommunicationStore';
import { reportLatestUpdate } from '../utils/otaUpdates';

export async function navigateToLogin(expired: boolean = false): Promise<void> {
  // Delegate navigation to frontend
  const { sendToDom } = domCommunicationStore.get();
  await sendToDom?.({
    action: 'NAVIGATE_TO_LOGIN',
    payload: { sessionExpired: expired },
  }).catch(error => {
    console.warn('NAVIGATE_TO_LOGIN failed to reach the WebView', error);
  });
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiFetchOptions {
  method?: HttpMethod;
  body?: object | FormData;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  useTagsOnly?: boolean;
  formData?: SerializedFormDataEntry[];
}

interface ApiError extends Error {
  status?: number;
  statusText?: string;
  data?: any;
}

interface IntegrityChallenge {
  challenge: string;
  challengeId: string;
}

const REFRESH_WAIT_TIMEOUT = 15_000;
const REFRESH_THRESHOLD = 30_000;
const MIN_REFRESH_DELAY = 10_000;

export const formatApiError = (responseBody: any, response: any) => {
  const apiError: ApiError = new Error('API request failed');
  apiError.status = response.status;
  apiError.statusText = response.statusText;
  apiError.data = responseBody;
  if (typeof responseBody === 'string') {
    apiError.message = responseBody;
  } else {
    const errorTypeApi = Object.keys(responseBody)?.[0];
    const errorType =
      API_FIELDS[errorTypeApi as keyof typeof API_FIELDS] ?? errorTypeApi;
    const errorTags = Object.values(responseBody)?.[0];
    const errorTag = Array.isArray(errorTags) ? errorTags[0] : errorTags;

    apiError.cause = errorType ?? null;
    apiError.message =
      apiError.data?.message || errorTag || apiError.statusText;
  }

  return apiError;
};

async function debugFetch(
  endpoint: string,
  init: RequestInit,
  source: NetworkRequest['source'] = 'native',
): Promise<Response> {
  const url = `${getEffectiveBackendUrl()}${endpoint}`;
  const { debugEnabled, logNetworkErrors, logNetworkSuccesses } =
    debugStore.get();
  if (!debugEnabled || (!logNetworkErrors && !logNetworkSuccesses)) {
    return fetch(url, init);
  }

  const request = {
    source,
    method: init.method ?? 'GET',
    endpoint,
    url,
    headers: (init.headers ?? {}) as Record<string, string>,
    requestBody: init.body,
  };
  const start = Date.now();
  try {
    const response = await fetch(url, init);
    if (response.status >= 400 ? logNetworkErrors : logNetworkSuccesses) {
      debugStore.get().addNetworkRequest({
        ...request,
        status: response.status,
        durationMs: Date.now() - start,
        responseBody: await response
          .clone()
          .text()
          .catch(() => undefined),
      });
    }
    return response;
  } catch (error: any) {
    if (!logNetworkErrors) throw error;
    debugStore.get().addNetworkRequest({
      ...request,
      durationMs: Date.now() - start,
      error:
        error instanceof TypeError
          ? {
              type: 'TypeError',
              message: error.message,
              details:
                'Possible causes: Internet connection issues or CORS error',
            }
          : error,
    });
    throw error;
  }
}

function toFormData(entries: SerializedFormDataEntry[]): FormData {
  const formData = new FormData();
  entries.forEach(([key, value]) => {
    if (typeof value === 'string') {
      formData.append(key, value);
      return;
    }
    const { base64, name, type } = value;
    // expo fetch encodes object parts via bytes()
    formData.append(key, {
      name,
      type,
      bytes: async () => Uint8Array.from(atob(base64), c => c.charCodeAt(0)),
    } as any);
  });
  return formData;
}

async function apiFetchOnce<T = any>(
  endpoint: string,
  options: ApiFetchOptions = {},
  source: NetworkRequest['source'] = 'native',
): Promise<T> {
  if (accessTokenRefresh) {
    await accessTokenRefresh;
  }

  const {
    method = 'GET',
    headers = {},
    credentials = 'same-origin',
    useTagsOnly = true,
    formData,
  } = options;

  const defaultHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-CSRFToken': Cookies.get('csrftoken') || '',
  };
  // the web export (e2e) is not the web frontend the backend compares against
  if (Platform.OS !== 'web') {
    defaultHeaders['X-Client-Platform'] = Platform.OS;
    defaultHeaders['X-Client-Version'] = Constants.expoConfig?.version ?? '';
    if (Updates.runtimeVersion)
      defaultHeaders['X-Client-Runtime-Version'] = Updates.runtimeVersion;
  }
  if (environment.allowNgrokRequests) {
    defaultHeaders['ngrok-skip-browser-warning'] = '69420';
  }

  if (useTagsOnly) {
    defaultHeaders['X-UseTagsOnly'] = 'true';
  }

  const authHeaders = {
    'X-CSRF-Bypass-Token': 'abc',
  } as Record<string, string>;
  const { accessToken } = useAuthStore.getState();
  if (accessToken) {
    authHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const fetchOptions: RequestInit = {
    method,
    headers: { ...defaultHeaders, ...headers, ...authHeaders },
    credentials,
  };

  const body = formData ? toFormData(formData) : options.body;
  if (body) {
    if (body instanceof FormData) {
      fetchOptions.body = body;
      // Remove Content-Type header when sending FormData
      delete (fetchOptions.headers as Record<string, string>)['Content-Type'];
    } else {
      fetchOptions.body = JSON.stringify(body);
    }
  }

  try {
    const response = await debugFetch(endpoint, fetchOptions, source);
    useClientUpdateStore
      .getState()
      .reportUpdate(response.headers.get('X-Client-Update'));
    reportLatestUpdate(response.headers.get('X-Latest-Ota-Update'));

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (errorData?.code === 'token_not_valid') {
        throw {
          ...errorData,
          status: response.status,
          message: errorData.detail ?? 'Token not valid',
        };
      }
      throw formatApiError(errorData, response);
    }

    try {
      return (await response.json()) as T;
    } catch {
      return null as T;
    }
  } catch (error: any) {
    throw error instanceof Error
      ? {
          message: error.message,
          status: (error as any).status,
          statusText: (error as any).statusText,
          data: (error as any).data,
          code: (error as any).data?.code,
          cause: (error as any).cause,
        }
      : error;
  }
}

type TokenError = {
  status?: number;
  code?: string;
  data?: { code?: string; detail?: string };
};

function isTokenError(error: TokenError | undefined | null): boolean {
  const tokenMissingError =
    error?.status === 403 &&
    (!useAuthStore.getState().accessToken ||
      error?.data?.detail === 'Authentication credentials were not provided.');
  return (
    error?.status === 401 ||
    error?.code === 'token_not_valid' ||
    error?.data?.code === 'token_not_valid' ||
    tokenMissingError
  );
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: ApiFetchOptions = {},
  source: NetworkRequest['source'] = 'native',
): Promise<T> {
  try {
    const result = await apiFetchOnce<T>(endpoint, options, source);

    if (endpoint === IS_AUTHENTICATED_ENDPOINT && result === false) {
      const status = await refreshAccessTokens(true);
      if (status === TokenStatus.VALID) {
        return apiFetchOnce<T>(endpoint, options, source);
      }
    }

    return result;
  } catch (error: any) {
    if (!isTokenError(error)) throw error;

    const status = await refreshAccessTokens(true);
    if (status === TokenStatus.VALID) {
      return apiFetchOnce<T>(endpoint, options, source);
    }

    if (status === TokenStatus.EXPIRED || status === TokenStatus.MISSING) {
      await navigateToLogin(status === TokenStatus.EXPIRED);
    }
    throw error;
  }
}

// Integrity check logic

const APP_INTEGRITY_KEY_ID_KEY = 'APP_INTEGRITY_KEY_ID';

export async function requestIntegrityCheck(): Promise<IntegrityCheck> {
  const { bypassIntegrityChecks, integrityBypassToken } =
    useDebugStore.getState();
  const bypassToken =
    environmentNative.integrityBypassToken ||
    (bypassIntegrityChecks ? integrityBypassToken : null);
  if (bypassToken) {
    return bypassIntegrityCheck(bypassToken);
  }

  switch (Platform.OS) {
    case 'android':
      return requestIntegrityCheckAndroid();
    case 'macos':
    case 'ios':
      return requestIntegrityCheckIOS();
    case 'web':
      return requestIntegrityCheckWeb();
    default:
      throw new Error(
        `Platform ${Platform.OS} not supported for integrity check`,
      );
  }
}

async function bypassIntegrityCheck(
  bypassToken: string,
): Promise<IntegrityCheck> {
  switch (Platform.OS) {
    case 'android':
      return {
        platform: 'android',
        challengeId: 'bypass',
        integrityToken: 'bypass',
        bypassToken,
      };
    case 'macos':
    case 'ios':
      return {
        platform: 'ios',
        keyId: 'bypass',
        challengeId: 'bypass',
        attestationObject: 'bypass',
        bypassToken,
      };
    case 'web':
      return { platform: 'web', bypassToken };
    default:
      throw new Error(
        `Platform ${Platform.OS} not supported for integrity check`,
      );
  }
}

async function requestIntegrityCheckAndroid(): Promise<IntegrityCheckAndroid> {
  const { challenge, challengeId } = await fetchIntegrityChallenge();
  const cloudProjectNumber = environmentNative.googleCloudProjectNumber;
  await AppIntegrity.prepareIntegrityTokenProviderAsync(cloudProjectNumber);
  const integrityToken =
    await AppIntegrity.requestIntegrityCheckAsync(challenge);

  return { platform: 'android', challengeId, integrityToken };
}

async function requestIntegrityCheckIOS(): Promise<IntegrityCheckIOS> {
  if (!AppIntegrity.isSupported) {
    throw new Error('Integrity check not supported on device');
  }

  let keyId = await SecureStore.getItemAsync(APP_INTEGRITY_KEY_ID_KEY);
  if (!keyId) {
    keyId = await AppIntegrity.generateKeyAsync();

    await SecureStore.setItemAsync(APP_INTEGRITY_KEY_ID_KEY, keyId);
  }

  const { challenge, challengeId } = await fetchIntegrityChallenge();

  try {
    const attestationObject = await AppIntegrity.attestKeyAsync(
      keyId,
      challenge,
    );
    return { platform: 'ios', keyId, challengeId, attestationObject };
  } catch (error) {
    if (
      (error as { code?: string })?.code !==
      'ERR_APP_INTEGRITY_SERVER_UNAVAILABLE'
    ) {
      await SecureStore.deleteItemAsync(APP_INTEGRITY_KEY_ID_KEY);
    }
    throw new Error('Integrity check failed', { cause: error });
  }
}

async function requestIntegrityCheckWeb(): Promise<IntegrityCheck> {
  return { platform: 'web', bypassToken: 'bypassChangeMe!' };
}

async function fetchIntegrityChallenge(): Promise<IntegrityChallenge> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-CSRFToken': Cookies.get('csrftoken') || '',
    'X-CSRF-Bypass-Token': 'abc',
  };
  if (environment.allowNgrokRequests) {
    headers['ngrok-skip-browser-warning'] = '69420';
  }

  const response = await debugFetch('/api/integrity/challenge', {
    method: 'POST',
    headers,
  });

  const responseBody = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw formatApiError(responseBody, response);
  }

  return responseBody as IntegrityChallenge;
}

// redaclaration from frontend since import functions/constant functions seems to cause issues.
export function getIntegrityCheckRequestData(
  integrityCheck: IntegrityCheck,
): IntegrityCheckRequestData {
  if (integrityCheck.platform === 'android') {
    return {
      challenge_id: integrityCheck.challengeId,
      integrity_token: integrityCheck.integrityToken,
      bypass_token: integrityCheck.bypassToken,
    } satisfies IntegrityCheckRequestDataAndroid;
  }
  if (integrityCheck.platform === 'ios') {
    return {
      key_id: integrityCheck.keyId,
      challenge_id: integrityCheck.challengeId,
      attestation_object: integrityCheck.attestationObject,
      bypass_token: integrityCheck.bypassToken,
    } satisfies IntegrityCheckRequestDataIOS;
  }
  if (integrityCheck.platform === 'web') {
    return {
      bypass_token: integrityCheck.bypassToken,
    } satisfies IntegrityCheckRequestDataWeb;
  }
  throw new Error(`Unsupported platform for integrity check request data`);
}

// Token logic

const ACCESS_TOKEN_KEY = 'dom_auth_access_token';
const REFRESH_TOKEN_KEY = 'dom_auth_refresh_token';

export async function getAccessJwtToken() {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY).catch(() => null);
}

export async function getRefreshJwtToken() {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY).catch(() => null);
}

async function setOrDelete(key: string, value: string | undefined | null) {
  try {
    if (value) {
      await SecureStore.setItemAsync(key, value);
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  } catch {}
}

export async function saveJwtTokens(
  accessToken: string | undefined | null,
  refreshToken: string | undefined | null,
) {
  await setOrDelete(ACCESS_TOKEN_KEY, accessToken);
  await setOrDelete(REFRESH_TOKEN_KEY, refreshToken);
}

export async function clearJwtTokens() {
  await saveJwtTokens(null, null);
}

export async function loadStoredTokensIntoStore() {
  const accessToken = (await getAccessJwtToken()) ?? undefined;
  const refreshToken = (await getRefreshJwtToken()) ?? undefined;

  useAuthStore.setState({ accessToken, refreshToken });

  scheduleTokenRefresh();

  return { accessToken, refreshToken };
}

export enum TokenStatus {
  VALID,
  EXPIRED,
  MISSING,
  ERROR,
}

export async function updateTokens(
  accessToken: string | undefined | null,
  refreshToken: string | undefined | null,
): Promise<void> {
  const { setAccessToken, setRefreshToken } = useAuthStore.getState();

  setAccessToken(accessToken ?? undefined);
  setRefreshToken(refreshToken ?? undefined);

  mutate(IS_AUTHENTICATED_ENDPOINT);

  await saveJwtTokens(accessToken, refreshToken);

  scheduleTokenRefresh();
}

function getTokenExpiry(token: string | undefined): number | undefined {
  try {
    const payload = token?.split('.')?.[1];
    if (!payload) return undefined;
    const { exp } = JSON.parse(
      atob(payload.replace(/-/g, '+').replace(/_/g, '/')),
    );
    return typeof exp === 'number' ? exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

function getAccessTokenLifetime(): number {
  const expiry = getTokenExpiry(useAuthStore.getState().accessToken);
  const lifetime = expiry === undefined ? 0 : Math.max(0, expiry - Date.now());
  return lifetime;
}

let tokenRefreshTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleTokenRefresh() {
  if (tokenRefreshTimer) clearTimeout(tokenRefreshTimer);
  tokenRefreshTimer = undefined;

  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) return;

  const delay = Math.max(
    getAccessTokenLifetime() - REFRESH_THRESHOLD,
    MIN_REFRESH_DELAY,
  );

  tokenRefreshTimer = setTimeout(() => {
    refreshAccessTokens();
  }, delay);
}

let accessTokenRefresh: Promise<TokenStatus> | undefined = undefined;
export async function refreshAccessTokens(force = false): Promise<TokenStatus> {
  if (accessTokenRefresh) {
    return accessTokenRefresh;
  }

  const { refreshToken, tokenState: currentTokenState } =
    useAuthStore.getState();
  if (!refreshToken) {
    useAuthStore.setState({
      tokenState: {
        isRefreshing: false,
        status: TokenStatus.MISSING,
      },
    });
    await syncTokenStateToDom();
    return TokenStatus.MISSING;
  }

  const shouldRefresh = force || getAccessTokenLifetime() <= REFRESH_THRESHOLD;
  if (!shouldRefresh) {
    useAuthStore.setState({
      tokenState: {
        isRefreshing: false,
        status: TokenStatus.VALID,
      },
    });
    await syncTokenStateToDom();
    return TokenStatus.VALID;
  }

  const defaultHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (environment.allowNgrokRequests) {
    defaultHeaders['ngrok-skip-browser-warning'] = '69420';
  }
  const authHeaders = {
    'X-CSRF-Bypass-Token': 'abc',
  } as Record<string, string>;

  useAuthStore.setState({
    tokenState: {
      isRefreshing: true,
      status: currentTokenState?.status,
    },
  });
  syncTokenStateToDom();
  accessTokenRefresh = (async (): Promise<TokenStatus> => {
    try {
      const integrityData = await requestIntegrityCheck();
      const fetchOptions: RequestInit = {
        method: 'POST',
        headers: { ...defaultHeaders, ...authHeaders },
        body: JSON.stringify({
          refresh: refreshToken,
          ...getIntegrityCheckRequestData(integrityData),
        }),
      };

      const response = await debugFetch(
        `/api/token/refresh/${integrityData.platform}`,
        fetchOptions,
      );

      const responseBody = await response.json().catch(() => ({}));
      const { access, refresh } = responseBody ?? {};

      if (response.ok && access && refresh) {
        await updateTokens(access, refresh);
        return TokenStatus.VALID;
      }

      if (isTokenError({ ...responseBody, status: response.status })) {
        await updateTokens(undefined, undefined);
        return TokenStatus.EXPIRED;
      }

      return TokenStatus.ERROR;
    } catch {
      return TokenStatus.ERROR;
    } finally {
      accessTokenRefresh = undefined;
    }
  })();

  const tokenStatus = await Promise.race<TokenStatus>([
    accessTokenRefresh,
    new Promise(resolve =>
      setTimeout(() => resolve(TokenStatus.ERROR), REFRESH_WAIT_TIMEOUT),
    ),
  ]);

  if (tokenStatus === TokenStatus.ERROR) {
    scheduleTokenRefresh();
  }

  useAuthStore.setState({
    tokenState: {
      isRefreshing: false,
      status: tokenStatus,
    },
  });
  syncTokenStateToDom();

  return tokenStatus;
}

export async function syncTokenStateToDom() {
  const { sendToDom } = domCommunicationStore.get();
  const { isRefreshing, status } = authStore.get().tokenState ?? {};
  sendToDom?.({
    action: 'SET_TOKEN_STATE',
    payload: {
      isRefreshing: isRefreshing ?? false,
      status,
    },
  }).catch(() => {});
}
