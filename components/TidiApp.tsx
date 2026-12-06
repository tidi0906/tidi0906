'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createReviewApi,
  createTripApi,
  deleteReviewApi,
  deleteTripApi,
  fetchReviewsApi,
  fetchTripsApi,
  updateReviewApi,
  updateTripApi,
} from '@/lib/api-client';
import type { CarReview, Trip } from '@/lib/types';
import AppShell from './AppShell';
import ReviewSection from './ReviewSection';
import TravelSection from './TravelSection';

interface TidiAppProps {
  mode?: 'travel-overview' | 'travel-workspace' | 'review';
  initialTripId?: string | null;
  initialReviewId?: string | null;
}

export default function TidiApp({
  mode = 'travel-overview',
  initialTripId = null,
  initialReviewId = null,
}: TidiAppProps) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [reviews, setReviews] = useState<CarReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'error'>(
    'idle'
  );
  const tripPutQueuesRef = useRef<Record<string, Promise<void>>>({});
  const tripRevRef = useRef<Record<string, number>>({});
  const reviewPutQueuesRef = useRef<Record<string, Promise<void>>>({});
  const reviewRevRef = useRef<Record<string, number>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAll = useCallback(async (preserveError = false) => {
    if (!preserveError) {
      setIsLoading(true);
      setErrorMessage(null);
    }
    try {
      const [tripsData, reviewsData] = await Promise.all([
        fetchTripsApi(),
        fetchReviewsApi(),
      ]);
      setTrips(tripsData);
      setReviews(reviewsData);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối máy chủ Supabase.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchTripsApi(), fetchReviewsApi()])
      .then(([tripsData, reviewsData]) => {
        if (cancelled) return;
        setTrips(tripsData);
        setReviews(reviewsData);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối máy chủ Supabase.';
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreateTrip(newTrip: Trip) {
    setSyncStatus('saving');
    setErrorMessage(null);
    setTrips((prev) => [newTrip, ...prev]);
    try {
      const saved = await createTripApi(newTrip);
      setTrips((prev) => prev.map((t) => (t.id === newTrip.id ? saved : t)));
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi lưu chuyến đi.'
      );
      await loadAll(true);
      throw err;
    }
  }

  function handleUpdateTrip(updated: Trip): Promise<void> {
    const nextRev = (tripRevRef.current[updated.id] || 0) + 1;
    tripRevRef.current[updated.id] = nextRev;
    setSyncStatus('saving');
    setErrorMessage(null);
    setTrips((prev) => {
      const mapped = prev.map((t) => (t.id === updated.id ? updated : t));
      if (updated.sort_order !== undefined) {
        return [...mapped].sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
        );
      }
      return mapped;
    });

    const prevQueue = tripPutQueuesRef.current[updated.id] || Promise.resolve();
    const nextQueue = prevQueue
      .catch(() => {})
      .then(async () => {
        const saved = await updateTripApi(updated);
        if (tripRevRef.current[updated.id] === nextRev) {
          setTrips((prev) =>
            prev.map((t) =>
              t.id === updated.id
                ? {
                    ...saved,
                    ...(updated.sort_order !== undefined
                      ? { sort_order: updated.sort_order }
                      : {}),
                  }
                : t
            )
          );
          setSyncStatus('idle');
        }
      })
      .catch(async (err) => {
        if (tripRevRef.current[updated.id] === nextRev) {
          setSyncStatus('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Lỗi khi cập nhật chuyến đi.'
          );
          await loadAll(true);
        }
        throw err;
      });
    tripPutQueuesRef.current[updated.id] = nextQueue.catch(() => {});
    return nextQueue;
  }

  async function handleDeleteTrip(tripId: string): Promise<boolean> {
    if (!confirm('Bạn có chắc chắn muốn xóa kế hoạch chuyến đi này?')) {
      return false;
    }
    setSyncStatus('saving');
    setErrorMessage(null);
    try {
      await deleteTripApi(tripId);
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      setSyncStatus('idle');
      return true;
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi xóa chuyến đi.'
      );
      throw err;
    }
  }

  async function handleCreateReview(newReview: CarReview) {
    setSyncStatus('saving');
    setErrorMessage(null);
    setReviews((prev) => [newReview, ...prev]);
    try {
      const saved = await createReviewApi(newReview);
      setReviews((prev) =>
        prev.map((r) => (r.id === newReview.id ? saved : r))
      );
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi lưu bài review.'
      );
      await loadAll(true);
      throw err;
    }
  }

  function handleUpdateReview(updated: CarReview): Promise<void> {
    const nextRev = (reviewRevRef.current[updated.id] || 0) + 1;
    reviewRevRef.current[updated.id] = nextRev;
    setSyncStatus('saving');
    setErrorMessage(null);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

    const prevQueue =
      reviewPutQueuesRef.current[updated.id] || Promise.resolve();
    const nextQueue = prevQueue
      .catch(() => {})
      .then(async () => {
        const saved = await updateReviewApi(updated);
        if (reviewRevRef.current[updated.id] === nextRev) {
          setReviews((prev) =>
            prev.map((r) => (r.id === updated.id ? saved : r))
          );
          setSyncStatus('idle');
        }
      })
      .catch(async (err) => {
        if (reviewRevRef.current[updated.id] === nextRev) {
          setSyncStatus('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Lỗi khi cập nhật bài review.'
          );
          await loadAll(true);
        }
        throw err;
      });
    reviewPutQueuesRef.current[updated.id] = nextQueue.catch(() => {});
    return nextQueue;
  }

  async function handleDeleteReview(reviewId: string): Promise<boolean> {
    if (!confirm('Bạn có chắc chắn muốn xóa bài review xe này?')) return false;
    setSyncStatus('saving');
    setErrorMessage(null);
    try {
      await deleteReviewApi(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      setSyncStatus('idle');
      return true;
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi xóa bài review.'
      );
      throw err;
    }
  }

  return (
    <AppShell
      syncStatus={syncStatus}
      errorMessage={errorMessage}
      onRetry={() => loadAll(false)}
    >
      {isLoading ? (
        <div className="py-24 flex flex-col items-center justify-center text-gray-400 gap-3">
          <i className="fa-solid fa-spinner fa-spin text-3xl text-sport-orange" />
          <p className="text-sm font-semibold">
            Đang tải dữ liệu dùng chung từ Supabase...
          </p>
        </div>
      ) : mode === 'review' ? (
        <ReviewSection
          reviews={reviews}
          initialReviewId={initialReviewId}
          onCreateReview={handleCreateReview}
          onUpdateReview={handleUpdateReview}
          onDeleteReview={handleDeleteReview}
        />
      ) : (
        <TravelSection
          trips={trips}
          initialViewMode={
            mode === 'travel-workspace' ? 'workspace' : 'overview'
          }
          initialTripId={initialTripId}
          onCreateTrip={handleCreateTrip}
          onUpdateTrip={handleUpdateTrip}
          onDeleteTrip={handleDeleteTrip}
        />
      )}
    </AppShell>
  );
}
