import type { CarReview, Trip } from './types';

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchTripsApi(): Promise<Trip[]> {
  const res = await fetch('/api/trips', { cache: 'no-store' });
  const data = await handleJson<{ trips: Trip[] }>(res);
  return data.trips;
}

export async function createTripApi(trip: Trip): Promise<Trip> {
  const res = await fetch('/api/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(trip),
  });
  const data = await handleJson<{ trip: Trip }>(res);
  return data.trip;
}

export async function updateTripApi(trip: Trip): Promise<Trip> {
  const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(trip),
  });
  const data = await handleJson<{ trip: Trip }>(res);
  return data.trip;
}

export async function deleteTripApi(id: string): Promise<void> {
  const res = await fetch(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await handleJson<{ deleted: boolean }>(res);
}

export async function fetchReviewsApi(): Promise<CarReview[]> {
  const res = await fetch('/api/reviews', { cache: 'no-store' });
  const data = await handleJson<{ reviews: CarReview[] }>(res);
  return data.reviews;
}

export async function createReviewApi(review: CarReview): Promise<CarReview> {
  const res = await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  });
  const data = await handleJson<{ review: CarReview }>(res);
  return data.review;
}

export async function updateReviewApi(review: CarReview): Promise<CarReview> {
  const res = await fetch(`/api/reviews/${encodeURIComponent(review.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  });
  const data = await handleJson<{ review: CarReview }>(res);
  return data.review;
}

export async function deleteReviewApi(id: string): Promise<void> {
  const res = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await handleJson<{ deleted: boolean }>(res);
}

export async function resetDemoDataApi(): Promise<{
  trips: Trip[];
  reviews: CarReview[];
}> {
  const res = await fetch('/api/reset', { method: 'POST' });
  return handleJson<{ trips: Trip[]; reviews: CarReview[] }>(res);
}
