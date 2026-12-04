'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  createReviewApi,
  createTripApi,
  deleteReviewApi,
  deleteTripApi,
  fetchReviewsApi,
  fetchTripsApi,
  resetDemoDataApi,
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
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
    loadAll();
  }, [loadAll]);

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
      await loadAll();
    }
  }

  async function handleUpdateTrip(updated: Trip) {
    setSyncStatus('saving');
    setErrorMessage(null);
    setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    try {
      const saved = await updateTripApi(updated);
      setTrips((prev) => prev.map((t) => (t.id === updated.id ? saved : t)));
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi cập nhật chuyến đi.'
      );
      await loadAll();
    }
  }

  async function handleDeleteTrip(tripId: string) {
    if (!confirm('Bạn có chắc chắn muốn xóa kế hoạch chuyến đi này?')) return;
    setSyncStatus('saving');
    setErrorMessage(null);
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
    try {
      await deleteTripApi(tripId);
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi xóa chuyến đi.'
      );
      await loadAll();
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
      await loadAll();
    }
  }

  async function handleUpdateReview(updated: CarReview) {
    setSyncStatus('saving');
    setErrorMessage(null);
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    try {
      const saved = await updateReviewApi(updated);
      setReviews((prev) => prev.map((r) => (r.id === updated.id ? saved : r)));
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi cập nhật bài review.'
      );
      await loadAll();
    }
  }

  async function handleDeleteReview(reviewId: string) {
    if (!confirm('Bạn có chắc chắn muốn xóa bài review xe này?')) return;
    setSyncStatus('saving');
    setErrorMessage(null);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    try {
      await deleteReviewApi(reviewId);
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi xóa bài review.'
      );
      await loadAll();
    }
  }

  async function handleResetDemoData() {
    if (
      !confirm(
        'Bạn có muốn khôi phục lại toàn bộ dữ liệu mẫu ban đầu trên Supabase không?'
      )
    ) {
      return;
    }
    setSyncStatus('saving');
    setErrorMessage(null);
    try {
      const res = await resetDemoDataApi();
      setTrips(res.trips);
      setReviews(res.reviews);
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi khôi phục dữ liệu mẫu.'
      );
    }
  }

  return (
    <AppShell
      syncStatus={syncStatus}
      errorMessage={errorMessage}
      onRetry={loadAll}
      onResetDemoData={handleResetDemoData}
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
