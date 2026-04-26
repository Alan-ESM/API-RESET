import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosError } from 'axios';
import { NativeModules } from 'react-native';

import {
  Course,
  CreateGradePayload,
  CreateStudentPayload,
  LoginResponse,
  StudentDetail,
  StudentListResponse,
} from '../types';

const API_PORT = (process.env.EXPO_PUBLIC_API_PORT || '8000').trim();
const API_URL_STORAGE_KEY = 'studentcore_api_url';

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
  const sourceUrl =
    (NativeModules as { SourceCode?: { scriptURL?: string } }).SourceCode?.scriptURL || null;
  return extractHost(sourceUrl);
}

function buildAutoApiBaseUrl(): string {
  const explicitUrl = (process.env.EXPO_PUBLIC_API_URL || '').trim();
  if (explicitUrl) {
    return normalizeApiBaseUrl(explicitUrl);
  }

  const detectedHost = getDetectedHost();
  if (detectedHost) {
    return `http://${detectedHost}:${API_PORT}`;
  }

  return `http://127.0.0.1:${API_PORT}`;
}

async function ensureHydrated(): Promise<void> {
  if (hydrated) {
    return;
  }

  try {
    const stored = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    manualApiBaseUrl = stored ? normalizeApiBaseUrl(stored) : null;
  } catch {
    manualApiBaseUrl = null;
  } finally {
    hydrated = true;
  }
}

async function createApiClient(token?: string) {
  const baseURL = await getApiBaseUrl();
  return axios.create({
    baseURL,
    timeout: 10000,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}

function formatAxiosError(error: unknown): Error {
  const fallback = 'Une erreur reseau est survenue.';
  if (!axios.isAxiosError(error)) {
    return new Error(fallback);
  }

  const axiosError = error as AxiosError<{ detail?: string }>;
  if (axiosError.response?.data?.detail) {
    return new Error(axiosError.response.data.detail);
  }
  if (axiosError.code === 'ECONNABORTED') {
    return new Error("Le serveur met trop de temps a repondre.");
  }
  return new Error(fallback);
}

export function normalizeApiBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("L'adresse du serveur ne peut pas etre vide.");
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return stripTrailingSlash(withProtocol);
}

export async function getApiBaseUrl(): Promise<string> {
  await ensureHydrated();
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

export async function getApiConnectionHints(baseUrl?: string): Promise<string[]> {
  const resolvedBaseUrl = baseUrl || (await getApiBaseUrl());
  return [
    `URL actuelle: ${resolvedBaseUrl}`,
    'Lancer le backend avec: uvicorn main:app --host 0.0.0.0 --port 8000 --reload',
    'Verifier que le telephone et le PC sont sur le meme reseau Wi-Fi.',
    "Si besoin, saisir l'IP locale du PC manuellement dans l'ecran de connexion.",
  ];
}

export async function apiHealthCheck(customBaseUrl?: string): Promise<boolean> {
  try {
    const baseURL = customBaseUrl ? normalizeApiBaseUrl(customBaseUrl) : await getApiBaseUrl();
    await axios.get(`${baseURL}/health`, { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

export async function apiLogin(email: string, password: string): Promise<LoginResponse> {
  try {
    const client = await createApiClient();
    const response = await client.post<LoginResponse>('/auth/login', { email, password });
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}

export async function apiGetStudents(
  token: string,
  page: number,
  pageSize: number,
  search: string
): Promise<StudentListResponse> {
  try {
    const client = await createApiClient(token);
    const response = await client.get<StudentListResponse>('/students', {
      params: {
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
      },
    });
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}

export async function apiGetStudent(token: string, studentId: number): Promise<StudentDetail> {
  try {
    const client = await createApiClient(token);
    const response = await client.get<StudentDetail>(`/students/${studentId}`);
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}

export async function apiGetCourses(token: string): Promise<Course[]> {
  try {
    const client = await createApiClient(token);
    const response = await client.get<Course[]>('/students/courses');
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}

export async function apiCreateStudent(
  token: string,
  payload: CreateStudentPayload
): Promise<StudentDetail> {
  try {
    const client = await createApiClient(token);
    const response = await client.post<StudentDetail>('/students', payload);
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}

export async function apiCreateGrade(
  token: string,
  payload: CreateGradePayload
) {
  try {
    const client = await createApiClient(token);
    const response = await client.post('/grades', payload);
    return response.data;
  } catch (error) {
    throw formatAxiosError(error);
  }
}
