import type { Trip } from './types';

const HTTP_URL_REGEX = /^https?:\/\//i;

/**
 * Allows only http:// or https:// URLs. Rejects javascript:, data:, vbscript:, etc.
 */
export function sanitizeHttpUrl(url?: string | null): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return HTTP_URL_REGEX.test(trimmed) ? trimmed : '';
}

/**
 * Sanitizes all gmapsUrl fields in a Trip payload on both server and client.
 */
export function sanitizeTripUrls(trip: Trip): Trip {
  return {
    ...trip,
    baseHotel: trip.baseHotel
      ? {
          ...trip.baseHotel,
          gmapsUrl: sanitizeHttpUrl(trip.baseHotel.gmapsUrl),
        }
      : null,
    places: Array.isArray(trip.places)
      ? trip.places.map((p) => ({
          ...p,
          gmapsUrl: sanitizeHttpUrl(p.gmapsUrl),
        }))
      : [],
    spotPool: Array.isArray(trip.spotPool)
      ? trip.spotPool.map((s) => ({
          ...s,
          gmapsUrl: sanitizeHttpUrl(s.gmapsUrl),
        }))
      : trip.spotPool,
  };
}
