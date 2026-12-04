import {
  clearAdminToken,
  getAdminToken,
  requestAdminToken,
} from './admin-token-client';
import type { CarReview, Trip } from './types';

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === 'string' && data.error) {
      return data.error;
    }
  } catch {
    // ignore JSON parse failure
  }
  return `HTTP ${res.status}`;
}

async function mutateWithAuth<T>(
  url: string,
  init: RequestInit
): Promise<T> {
  const buildHeaders = (token: string | null): HeadersInit => ({
    ...(init.headers || {}),
    ...(token ? { 'x-admin-token': token } : {}),
  });

  let res = await fetch(url, {
    ...init,
    headers: buildHeaders(getAdminToken()),
  });

  if (res.status === 401) {
    const errMsg = await parseErrorMessage(res);
    const hadToken = Boolean(getAdminToken());
    if (hadToken) {
      clearAdminToken();
    }

    const newToken = await requestAdminToken(
      hadToken ? errMsg : undefined
    );
    if (!newToken) {
      throw new Error(errMsg);
    }

    // Retry exactly once with the newly entered token
    res = await fetch(url, {
      ...init,
      headers: buildHeaders(newToken),
    });

    if (res.status === 401) {
      clearAdminToken();
      throw new Error(await parseErrorMessage(res));
    }
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchTripsApi(): Promise<Trip[]> {
  const res = await fetch('/api/trips', { cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data.trips as Trip[];
}

export async function createTripApi(trip: Trip): Promise<Trip> {
  const data = await mutateWithAuth<{ trip: Trip }>('/api/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(trip),
  });
  return data.trip;
}

export async function updateTripApi(trip: Trip): Promise<Trip> {
  const data = await mutateWithAuth<{ trip: Trip }>(
    `/api/trips/${encodeURIComponent(trip.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trip),
    }
  );
  return data.trip;
}

export async function deleteTripApi(id: string): Promise<void> {
  await mutateWithAuth<{ deleted: boolean }>(
    `/api/trips/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function fetchReviewsApi(): Promise<CarReview[]> {
  const res = await fetch('/api/reviews', { cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data.reviews as CarReview[];
}

export async function createReviewApi(review: CarReview): Promise<CarReview> {
  const data = await mutateWithAuth<{ review: CarReview }>('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  });
  return data.review;
}

export async function updateReviewApi(review: CarReview): Promise<CarReview> {
  const data = await mutateWithAuth<{ review: CarReview }>(
    `/api/reviews/${encodeURIComponent(review.id)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review),
    }
  );
  return data.review;
}

export async function deleteReviewApi(id: string): Promise<void> {
  await mutateWithAuth<{ deleted: boolean }>(
    `/api/reviews/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function resetDemoDataApi(): Promise<{
  trips: Trip[];
  reviews: CarReview[];
}> {
  return mutateWithAuth<{ trips: Trip[]; reviews: CarReview[] }>('/api/reset', {
    method: 'POST',
  });
}
