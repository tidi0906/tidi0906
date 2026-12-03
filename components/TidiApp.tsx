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
import ReviewSection from './ReviewSection';
import TravelSection from './TravelSection';

export default function TidiApp() {
  const [currentTab, setCurrentTab] = useState<'travel' | 'review'>('travel');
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
      await updateTripApi(updated);
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi cập nhật chuyến đi.'
      );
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
      await updateReviewApi(updated);
      setSyncStatus('idle');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Lỗi khi cập nhật bài review.'
      );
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
    <>
      {/* TOP NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-matte-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sport-orange to-orange-600 flex items-center justify-center shadow-glow-orange">
              <i className="fa-solid fa-gauge-high text-white text-sm sm:text-lg" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-xl font-extrabold tracking-tight text-white">
                Tidi<span className="text-sport-orange">09</span>
                <span className="text-sport-cyanBright">06</span>
              </span>
              {syncStatus === 'saving' && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sport-cyan/15 border border-sport-cyan/30 text-[10px] font-bold text-sport-cyanBright">
                  <i className="fa-solid fa-spinner fa-spin" />
                  Đang lưu...
                </span>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav
            className="flex items-center bg-matte-900/90 p-1 sm:p-1.5 rounded-xl border border-white/10"
            aria-label="Main Navigation"
          >
            <button
              type="button"
              onClick={() => setCurrentTab('travel')}
              className={
                currentTab === 'travel'
                  ? 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 bg-gradient-to-r from-sport-orange to-orange-600 text-white shadow-glow-orange'
                  : 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 text-gray-400 hover:text-white'
              }
            >
              <i className="fa-solid fa-route" />
              <span>Kế Hoạch Đi Chơi</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentTab('review')}
              className={
                currentTab === 'review'
                  ? 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 bg-gradient-to-r from-sport-cyan to-cyan-600 text-matte-950 shadow-glow-cyan'
                  : 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 text-gray-400 hover:text-white'
              }
            >
              <i className="fa-solid fa-car-side" />
              <span>Review Xe</span>
            </button>
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-10">
        {errorMessage && (
          <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <div className="flex items-start gap-2.5">
              <i className="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold">Lỗi đồng bộ dữ liệu Supabase:</p>
                <p className="text-rose-300/90 mt-0.5">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold shrink-0 w-fit"
            >
              Thử lại
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center text-gray-400 gap-3">
            <i className="fa-solid fa-spinner fa-spin text-3xl text-sport-orange" />
            <p className="text-sm font-semibold">
              Đang tải dữ liệu dùng chung từ Supabase...
            </p>
          </div>
        ) : currentTab === 'travel' ? (
          <TravelSection
            trips={trips}
            onCreateTrip={handleCreateTrip}
            onUpdateTrip={handleUpdateTrip}
            onDeleteTrip={handleDeleteTrip}
          />
        ) : (
          <ReviewSection
            reviews={reviews}
            onCreateReview={handleCreateReview}
            onUpdateReview={handleUpdateReview}
            onDeleteReview={handleDeleteReview}
          />
        )}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-matte-950/90 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <p>
            <span className="text-gray-300 font-semibold">Tidi0906</span> — Không
            gian chia sẻ kế hoạch chuyến đi &amp; đánh giá xe (Supabase
            PostgreSQL).
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleResetDemoData}
              className="text-gray-400 hover:text-sport-orange transition-colors flex items-center gap-1.5"
              title="Khôi phục dữ liệu mẫu ban đầu"
            >
              <i className="fa-solid fa-rotate-left" />
              <span>Khôi phục dữ liệu mẫu</span>
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
