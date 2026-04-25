import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { NativeModules } from 'react-native';

const API_PORT = process.env.EXPO_PUBLIC_API_PORT?.trim() || '8000';
const API_PREFIX = '/api/v1';
const HEALTH_PATH = '/health';
const API_URL_STORAGE_KEY = 'xaf_sentry_api_url';

type ConstantsWithExpoHost = typeof Constants & {
  expoConfig?: {
    hostUri?: string;
    extra?: {
      apiUrl?: string;
    };
  };
  expoGoConfig?: {
    debuggerHost?: string;
  };
  manifest2?: {
    extra?: {
      expoClient?: {
        hostUri?: string;
      };
    };
  };
};

let hydrated = false;
let manualApiBaseUrl: string | null = null;

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function extractHost(rawValue?: string | null): string | null {
  if (!rawValue) {
    return null;
  }

  const normalized = rawValue.replace(/^[a-z]+:\/\//i, '');
  const hostWithPort = normalized.split('/')[0];
  const host = hostWithPort.split(':')[0]?.trim();

  return host || null;
}

function getDetectedHost(): string | null {
  const expoConstants = Constants as ConstantsWithExpoHost;
  const sourceCodeUrl =
    (NativeModules as { SourceCode?: { scriptURL?: string } }).SourceCode?.scriptURL || null;

  const candidates = [
    expoConstants.expoConfig?.extra?.apiUrl,
    expoConstants.expoConfig?.hostUri,
    expoConstants.expoGoConfig?.debuggerHost,
    expoConstants.manifest2?.extra?.expoClient?.hostUri,
    sourceCodeUrl,
  ];

  for (const candidate of candidates) {
    const host = extractHost(candidate);
    if (host) {
      return host;
    }
  }

  return null;
}

function buildAutoApiBaseUrl(): string {
  const explicitApiUrl =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    ((Constants as ConstantsWithExpoHost).expoConfig?.extra?.apiUrl ?? '').trim();

  if (explicitApiUrl) {
    return normalizeApiBaseUrl(explicitApiUrl);
  }

  const detectedHost = getDetectedHost();
  if (detectedHost) {
    return `http://${detectedHost}:${API_PORT}${API_PREFIX}`;
  }

  return `http://127.0.0.1:${API_PORT}${API_PREFIX}`;
}

export function normalizeApiBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("L'adresse du serveur ne peut pas etre vide.");
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  const url = new URL(withProtocol);

  if (!url.port) {
    url.port = API_PORT;
  }

  const currentPath = stripTrailingSlash(url.pathname || '');
  if (!currentPath || currentPath === '') {
    url.pathname = API_PREFIX;
  } else if (currentPath === HEALTH_PATH) {
    url.pathname = API_PREFIX;
  } else if (!currentPath.endsWith(API_PREFIX)) {
    url.pathname = `${currentPath}${API_PREFIX}`;
  }

  return stripTrailingSlash(url.toString());
}

async function ensureHydrated(): Promise<void> {
  if (hydrated) {
    return;
  }

  try {
    const storedUrl = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    manualApiBaseUrl = storedUrl ? normalizeApiBaseUrl(storedUrl) : null;
  } catch {
    manualApiBaseUrl = null;
  } finally {
    hydrated = true;
  }
}

export async function getApiBaseUrl(): Promise<string> {
  await ensureHydrated();
  return manualApiBaseUrl || buildAutoApiBaseUrl();
}

export function getApiBaseUrlSync(): string {
  return manualApiBaseUrl || buildAutoApiBaseUrl();
}

export async function setManualApiBaseUrl(input: string): Promise<string> {
  await ensureHydrated();
  const normalized = normalizeApiBaseUrl(input);
  manualApiBaseUrl = normalized;
  await AsyncStorage.setItem(API_URL_STORAGE_KEY, normalized);
  return normalized;
}

export async function clearManualApiBaseUrl(): Promise<void> {
  await ensureHydrated();
  manualApiBaseUrl = null;
  await AsyncStorage.removeItem(API_URL_STORAGE_KEY);
}

export async function hasManualApiBaseUrl(): Promise<boolean> {
  await ensureHydrated();
  return Boolean(manualApiBaseUrl);
}

function getHealthcheckUrl(baseUrl: string): string {
  return baseUrl.replace(API_PREFIX, HEALTH_PATH);
}

export async function getApiConnectionHints(baseUrl?: string): Promise<string[]> {
  const resolvedBaseUrl = baseUrl || (await getApiBaseUrl());
  const usingManualUrl = await hasManualApiBaseUrl();

  return [
    `URL actuelle: ${resolvedBaseUrl}`,
    'Lance le backend avec: uvicorn main:app --host 0.0.0.0 --port 8000 --reload',
    'Le telephone et le PC doivent etre sur le meme Wi-Fi.',
    usingManualUrl
      ? "Si tu as change de reseau, utilise 'Mode auto' ou mets la nouvelle adresse du PC."
      : "Si le mode auto ne trouve pas le PC, entre manuellement l'adresse du serveur.",
  ];
}

async function formatNetworkError(baseUrl: string): Promise<Error> {
  const hints = await getApiConnectionHints(baseUrl);
  return new Error('Impossible de contacter le serveur.\n\n' + hints.map((hint) => `- ${hint}`).join('\n'));
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(async () => {
      const baseUrl = await getApiBaseUrl();
      const hints = await getApiConnectionHints(baseUrl);
      reject(
        new Error('Le serveur ne repond pas.\n\n' + hints.map((hint) => `- ${hint}`).join('\n'))
      );
    }, timeoutMs);

    fetch(url, options)
      .then(resolve)
      .catch(async (err) => {
        clearTimeout(timer);
        const baseUrl = await getApiBaseUrl();
        if (err.message === 'Network request failed') {
          reject(await formatNetworkError(baseUrl));
        } else {
          reject(err);
        }
      })
      .finally(() => clearTimeout(timer));
  });
}

function guessMimeTypeFromUri(uri: string): string {
  const lowerUri = uri.toLowerCase();
  if (lowerUri.endsWith('.png')) return 'image/png';
  if (lowerUri.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: number;
    username: string;
    email: string;
    role: string;
  };
}

export interface RegisterResponse {
  message: string;
  user: {
    id: number;
    username: string;
    email: string;
    role: string;
    created_at?: string | null;
  };
}

export interface DetectionResponse {
  detection_id: number;
  verdict: 'AUTHENTIQUE' | 'FAUX BILLET';
  is_authentic: boolean;
  confidence_score: number;
  confidence_percent: string;
  processing_time_ms: number;
  bill_info: { value: number | null; currency: string };
  analysis_details: {
    opencv: { score: number; blur_score: number; rectangle_detected: boolean };
    cnn: { score: number; channel_variance?: number; gradient_magnitude: number; texture_entropy?: number };
    color: { score: number; hue_mean?: number; hue_std?: number; saturation_mean: number };
  };
  rejection_reason: string | null;
  capture_feedback: {
    quality_score: number;
    focus_score: number;
    brightness_mean: number;
    contrast_score: number;
    coverage_ratio: number;
    roi_source: string;
    tips: string[];
  };
  timestamp: string;
}

export interface HistoryItem {
  id: number;
  verdict: string;
  is_authentic: boolean;
  confidence_score: number;
  confidence_percent: string;
  bill_value: number | null;
  currency: string;
  rejection_reason: string | null;
  processing_time_ms: number;
  created_at: string;
}

export interface HistoryResponse {
  total: number;
  page: { skip: number; limit: number; count: number };
  detections: HistoryItem[];
}

export async function apiHealthCheck(customBaseUrl?: string): Promise<boolean> {
  try {
    const baseUrl = customBaseUrl ? normalizeApiBaseUrl(customBaseUrl) : await getApiBaseUrl();
    const response = await fetchWithTimeout(getHealthcheckUrl(baseUrl), { method: 'GET' }, 5000);
    return response.ok;
  } catch {
    return false;
  }
}

export async function apiLogin(username: string, password: string): Promise<LoginResponse> {
  const baseUrl = await getApiBaseUrl();
  const response = await fetchWithTimeout(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401) throw new Error("Nom d'utilisateur ou mot de passe incorrect.");
    if (response.status === 403) throw new Error("Compte desactive. Contactez l'administrateur.");
    if (response.status === 422) throw new Error('Donnees invalides. Verifiez les champs.');
    throw new Error(data.detail || 'Erreur de connexion inconnue');
  }

  return data;
}

export async function apiRegister(
  username: string,
  email: string,
  password: string
): Promise<RegisterResponse> {
  if (username.length < 3) throw new Error("Le nom d'utilisateur doit avoir au moins 3 caracteres.");
  if (!email.includes('@')) throw new Error('Adresse e-mail invalide.');
  if (password.length < 8) throw new Error('Le mot de passe doit avoir au moins 8 caracteres.');

  const baseUrl = await getApiBaseUrl();
  const response = await fetchWithTimeout(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 409) throw new Error(data.detail || "Ce nom d'utilisateur ou email est deja utilise.");
    if (response.status === 400) throw new Error(data.detail || 'Donnees invalides.');
    throw new Error(data.detail || 'Erreur lors de la creation du compte');
  }

  return data;
}

export async function apiDetect(
  token: string,
  imageUri: string,
  billValue?: number
): Promise<DetectionResponse> {
  const formData = new FormData();
  const imageType = guessMimeTypeFromUri(imageUri);

  formData.append(
    'image',
    {
      uri: imageUri,
      type: imageType,
      name: imageType === 'image/png' ? 'billet.png' : imageType === 'image/webp' ? 'billet.webp' : 'billet.jpg',
    } as any
  );

  if (billValue) {
    formData.append('bill_value', String(billValue));
  }

  const baseUrl = await getApiBaseUrl();
  const response = await fetchWithTimeout(
    `${baseUrl}/detect`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    },
    30000
  );

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401) throw new Error('Session expiree. Reconnectez-vous.');
    if (response.status === 400) throw new Error(data.detail || 'Image invalide ou trop volumineuse.');
    throw new Error(data.detail || "Erreur lors de l'analyse");
  }

  return data;
}

export async function apiGetHistory(
  token: string,
  skip: number = 0,
  limit: number = 20
): Promise<HistoryResponse> {
  const baseUrl = await getApiBaseUrl();
  const response = await fetchWithTimeout(`${baseUrl}/history?skip=${skip}&limit=${limit}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 401) throw new Error('Session expiree. Reconnectez-vous.');
    throw new Error(data.detail || "Erreur lors du chargement de l'historique");
  }

  return data;
}
