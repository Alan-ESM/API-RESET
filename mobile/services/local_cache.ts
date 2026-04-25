import AsyncStorage from '@react-native-async-storage/async-storage';

import { DetectionResponse, HistoryItem, HistoryResponse } from './api';

const HISTORY_CACHE_KEY = 'xaf_sentry_history_cache';
const LAST_SCAN_CACHE_KEY = 'xaf_sentry_last_scan';
const MAX_HISTORY_ITEMS = 50;

type CachedDetection = HistoryItem;

function toHistoryItem(result: DetectionResponse): CachedDetection {
  return {
    id: result.detection_id,
    verdict: result.verdict,
    is_authentic: result.is_authentic,
    confidence_score: result.confidence_score,
    confidence_percent: result.confidence_percent,
    bill_value: result.bill_info.value,
    currency: result.bill_info.currency,
    rejection_reason: result.rejection_reason,
    processing_time_ms: result.processing_time_ms,
    created_at: result.timestamp,
  };
}

export async function loadCachedHistory(): Promise<CachedDetection[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_CACHE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveHistoryCache(response: HistoryResponse): Promise<void> {
  try {
    await AsyncStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(response.detections.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Best effort cache.
  }
}

export async function saveDetectionInteraction(result: DetectionResponse): Promise<void> {
  const item = toHistoryItem(result);

  try {
    const current = await loadCachedHistory();
    const next = [item, ...current.filter((existing) => existing.id !== item.id)].slice(0, MAX_HISTORY_ITEMS);
    await AsyncStorage.multiSet([
      [HISTORY_CACHE_KEY, JSON.stringify(next)],
      [LAST_SCAN_CACHE_KEY, JSON.stringify(result)],
    ]);
  } catch {
    // Best effort cache.
  }
}

export async function loadLastScan(): Promise<DetectionResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_SCAN_CACHE_KEY);
    return raw ? (JSON.parse(raw) as DetectionResponse) : null;
  } catch {
    return null;
  }
}
