'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { FALLBACK_IMAGE } from '@/lib/default-data';
import {
  COUNTRIES,
  ENGINES,
  ensureReviewVariants,
  SEGMENTS,
} from '@/lib/review-helpers';
import type { CarReview } from '@/lib/types';
import ReviewDetailModal from './ReviewDetailModal';
import { AddReviewModal, AddVariantModal, CompareModal } from './ReviewModals';

interface ReviewSectionProps {
  reviews: CarReview[];
  initialReviewId?: string | null;
  onCreateReview: (rev: CarReview) => Promise<void>;
  onUpdateReview: (rev: CarReview) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<boolean | void>;
}

function renderStarRating(score: number) {
  const starsOutOfFive = Math.max(0, Math.min(5, score / 2));
  const fullStars = Math.floor(starsOutOfFive);
  const hasHalf = starsOutOfFive - fullStars >= 0.4;
  return Array.from({ length: 5 }, (_, i) => {
    if (i < fullStars) {
      return <i key={i} className="fa-solid fa-star text-amber-400" />;
    }
    if (i === fullStars && hasHalf) {
      return <i key={i} className="fa-solid fa-star-half-stroke text-amber-400" />;
    }
    return <i key={i} className="fa-regular fa-star text-gray-600" />;
  });
}

export default function ReviewSection({
  reviews,
  initialReviewId = null,
  onCreateReview,
  onUpdateReview,
  onDeleteReview,
}: ReviewSectionProps) {
  const router = useRouter();
  const [segmentFilter, setSegmentFilter] = useState<string>('Tất cả');
  const [engineFilter, setEngineFilter] = useState<string>('Tất cả');
  const [countryFilter, setCountryFilter] = useState<string>('Tất cả');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [detailReviewId, setDetailReviewId] = useState<string | null>(
    initialReviewId
  );
  const [showAddReviewModal, setShowAddReviewModal] = useState(false);
  const [showAddVariantModal, setShowAddVariantModal] = useState(false);
  const [compareCarId, setCompareCarId] = useState<string | null>(null);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const openDetail = useCallback(
    (id: string) => {
      setDetailReviewId(id);
      router.push(`/review-xe/${encodeURIComponent(id)}`);
    },
    [router]
  );

  const closeDetail = useCallback(() => {
    setDetailReviewId(null);
    router.push('/review-xe');
  }, [router]);

  const detailReview =
    reviews.find((r) => r.id === detailReviewId) || null;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (showAddVariantModal) {
          setShowAddVariantModal(false);
        } else if (showAddReviewModal) {
          setShowAddReviewModal(false);
        } else if (showCompareModal) {
          setShowCompareModal(false);
        } else if (detailReviewId) {
          closeDetail();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showAddVariantModal,
    showAddReviewModal,
    showCompareModal,
    detailReviewId,
    closeDetail,
  ]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filtered = reviews.filter((rev) => {
    const matchSegment =
      segmentFilter === 'Tất cả' || rev.segment === segmentFilter;
    const matchEngine =
      engineFilter === 'Tất cả' || rev.engine === engineFilter;
    const matchCountry =
      countryFilter === 'Tất cả' ||
      (rev.country || 'Việt Nam') === countryFilter;
    const matchSearch =
      !normalizedSearch ||
      rev.name.toLowerCase().includes(normalizedSearch) ||
      rev.engine.toLowerCase().includes(normalizedSearch) ||
      rev.segment.toLowerCase().includes(normalizedSearch) ||
      (rev.country || '').toLowerCase().includes(normalizedSearch) ||
      (rev.drivetrain || '').toLowerCase().includes(normalizedSearch);
    return matchSegment && matchEngine && matchCountry && matchSearch;
  });

  return (
    <section id="section-review" className="tab-panel">
      {/* Hero / Header Bar */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-matte-900/90 p-6 sm:p-8 mb-8">
        <div className="absolute -left-12 -top-12 w-56 h-56 rounded-full bg-sport-cyan/10 blur-3xl pointer-events-none" />
        <div className="absolute right-12 -bottom-16 w-56 h-56 rounded-full bg-sport-orange/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sport-cyan/15 border border-sport-cyan/30 text-sport-cyanBright text-xs font-bold uppercase tracking-wider mb-3">
              <i className="fa-solid fa-tachometer-alt" />
              <span>Garage &amp; Test Drive Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Góc Đánh Giá &amp;{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sport-cyanBright to-sport-orange">
                Trải Nghiệm Xe
              </span>
            </h1>
            <p className="text-gray-400 text-sm sm:text-base mt-2 max-w-2xl">
              Bấm vào từng thẻ xe để xem biểu đồ giá từng năm, thông số khung gầm,
              mức tiêu thụ nhiên liệu và so sánh chi tiết các năm hoặc phiên bản
              xe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCompareCarId(null);
                setShowCompareModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-matte-800 hover:bg-matte-700 text-sport-orange border border-sport-orange/40 font-bold text-sm transition-all duration-200 active:scale-95"
            >
              <i className="fa-solid fa-code-compare" />
              <span>So Sánh Xe</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddReviewModal(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-sport-cyan to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 text-matte-950 font-extrabold text-sm shadow-glow-cyan transition-all duration-200 active:scale-95"
            >
              <i className="fa-solid fa-plus" />
              <span>Viết Review Xe Mới</span>
            </button>
          </div>
        </div>

        {/* Smart Filters & Search Bar */}
        <div className="relative mt-6 pt-6 border-t border-white/10 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                Phân khúc xe
              </p>
              <div className="flex flex-nowrap overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap sm:overflow-visible items-center gap-2">
                {SEGMENTS.map((seg) => (
                  <button
                    key={seg}
                    type="button"
                    onClick={() => setSegmentFilter(seg)}
                    className={
                      segmentFilter === seg
                        ? 'shrink-0 whitespace-nowrap px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all bg-sport-cyan text-matte-950 shadow-glow-cyan'
                        : 'shrink-0 whitespace-nowrap px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all bg-matte-800 text-gray-300 hover:bg-matte-700 border border-white/10'
                    }
                  >
                    {seg}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full lg:w-72 shrink-0 self-end">
              <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên xe, động cơ..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan focus:ring-1 focus:ring-sport-cyan transition-colors"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Động cơ
            </p>
            <div className="flex flex-nowrap overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap sm:overflow-visible items-center gap-2">
              {ENGINES.map((eng) => (
                <button
                  key={eng}
                  type="button"
                  onClick={() => setEngineFilter(eng)}
                  className={
                    engineFilter === eng
                      ? 'shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-sport-orange text-white shadow-glow-orange'
                      : 'shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-matte-800 text-gray-300 hover:bg-matte-700 border border-white/10'
                  }
                >
                  {eng}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Quốc gia sản xuất xe
            </p>
            <div className="flex flex-nowrap overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap sm:overflow-visible items-center gap-2">
              {COUNTRIES.map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setCountryFilter(ct)}
                  className={
                    countryFilter === ct
                      ? 'shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-emerald-500 text-matte-950 shadow-lg'
                      : 'shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-matte-800 text-gray-300 hover:bg-matte-700 border border-white/10'
                  }
                >
                  {ct}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Review Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filtered.length === 0 ? (
          <div className="col-span-full py-16 text-center rounded-2xl border border-dashed border-white/15 bg-matte-900/50">
            <i className="fa-solid fa-car-burst text-4xl text-gray-600 mb-3" />
            <p className="text-gray-300 font-semibold">
              Không tìm thấy mẫu xe phù hợp bộ lọc.
            </p>
            <p className="text-gray-500 text-sm mt-1">
              Thử chọn lại Phân khúc / Động cơ hoặc viết bài review mới!
            </p>
          </div>
        ) : (
          filtered.map((rev) => (
            <article
              key={rev.id}
              role="button"
              tabIndex={0}
              onClick={() => openDetail(rev.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openDetail(rev.id);
                }
              }}
              className="group flex flex-col rounded-2xl bg-matte-900 border border-white/10 overflow-hidden hover:border-sport-cyan/60 hover:shadow-glow-cyan transition-all duration-300 cursor-pointer"
            >
              <div className="relative h-56 overflow-hidden">
                <Image
                  src={rev.image || FALLBACK_IMAGE}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  alt={rev.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-matte-900/35 to-transparent" />

                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg bg-sport-cyan/95 text-matte-950 text-[11px] font-extrabold uppercase tracking-wide">
                    {rev.segment}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-sport-orange/95 text-white text-[11px] font-bold">
                    {rev.engine}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-[11px] font-mono font-bold text-white">
                    {rev.year}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-emerald-500/90 text-matte-950 text-[11px] font-extrabold">
                    {rev.country || 'Việt Nam'}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-sport-cyan/40 text-[11px] font-bold text-sport-cyanBright">
                    {rev.variants?.length || 1} phiên bản
                  </span>
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCompareCarId(rev.id);
                      setShowCompareModal(true);
                    }}
                    title="So sánh năm / phiên bản"
                    className="px-2.5 h-8 rounded-lg bg-black/70 hover:bg-sport-orange text-gray-200 hover:text-white flex items-center gap-1 border border-white/10 text-[11px] font-bold transition-colors"
                  >
                    <i className="fa-solid fa-code-compare" />
                    <span className="hidden sm:inline">So sánh</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteReview(rev.id);
                    }}
                    title="Xóa bài review"
                    className="w-8 h-8 rounded-lg bg-black/70 hover:bg-red-500 text-gray-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors"
                  >
                    <i className="fa-solid fa-trash-can text-xs" />
                  </button>
                </div>

                <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs mb-1">
                      {renderStarRating(rev.score)}
                    </div>
                    <h3 className="text-xl font-extrabold text-white group-hover:text-sport-cyanBright transition-colors leading-tight">
                      {rev.name}
                    </h3>
                  </div>
                  <div className="shrink-0 px-3 py-1.5 rounded-xl bg-matte-950/90 border border-sport-orange/50 text-center">
                    <span className="text-lg font-extrabold font-mono text-sport-orange">
                      {Number(rev.score).toFixed(1)}
                    </span>
                    <span className="text-[11px] text-gray-400 font-mono">/10</span>
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-matte-850 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Công suất
                    </p>
                    <p className="text-xs font-bold font-mono text-sport-orange mt-0.5 truncate">
                      {rev.hp}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-matte-850 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Tiêu thụ
                    </p>
                    <p className="text-xs font-bold font-mono text-emerald-400 mt-0.5 truncate">
                      {rev.fuel || 'N/A'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-matte-850 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Dẫn động
                    </p>
                    <p className="text-xs font-bold text-white mt-0.5 truncate">
                      {(rev.drivetrain || 'FWD').split(' ')[0]}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-matte-850 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400">
                      Giá niêm yết
                    </p>
                    <p className="text-xs font-bold font-mono text-sport-cyanBright mt-0.5 truncate">
                      {rev.price}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 mb-1.5">
                      <i className="fa-solid fa-circle-plus" />
                      <span>Ưu điểm</span>
                    </h4>
                    <ul className="space-y-1 text-xs text-gray-300">
                      {(rev.pros || []).slice(0, 2).map((p, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <i className="fa-solid fa-check text-emerald-400 mt-0.5 shrink-0" />
                          <span className="line-clamp-1">{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5 mb-1.5">
                      <i className="fa-solid fa-circle-minus" />
                      <span>Nhược điểm</span>
                    </h4>
                    <ul className="space-y-1 text-xs text-gray-300">
                      {(rev.cons || []).slice(0, 2).map((c, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <i className="fa-solid fa-xmark text-rose-400 mt-0.5 shrink-0" />
                          <span className="line-clamp-1">{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 mt-auto flex items-center justify-between text-xs">
                  <span className="text-gray-400 flex items-center gap-1.5">
                    <i className="fa-solid fa-chart-line text-sport-cyanBright" />
                    <span>Biểu đồ giá &amp; Khung gầm</span>
                  </span>
                  <span className="font-bold text-sport-cyanBright flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    <span>Xem chi tiết</span>
                    <i className="fa-solid fa-arrow-right" />
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* MODALS */}
      {showAddReviewModal && (
        <AddReviewModal
          onClose={() => setShowAddReviewModal(false)}
          onCreateReview={async (rev) => {
            await onCreateReview(rev);
            setSegmentFilter('Tất cả');
            setEngineFilter('Tất cả');
            setCountryFilter('Tất cả');
            setShowAddReviewModal(false);
          }}
        />
      )}

      {detailReview && (
        <ReviewDetailModal
          review={detailReview}
          onClose={closeDetail}
          onUpdateReview={onUpdateReview}
          onDeleteReview={async (id) => {
            const deleted = await onDeleteReview(id);
            if (deleted !== false) closeDetail();
          }}
          onOpenCompare={(carId) => {
            setCompareCarId(carId);
            setShowCompareModal(true);
          }}
          onOpenAddVariant={() => setShowAddVariantModal(true)}
        />
      )}

      {showAddVariantModal && detailReview && (
        <AddVariantModal
          review={detailReview}
          onClose={() => setShowAddVariantModal(false)}
          onAddVariant={async (newVariant) => {
            const existingVariants = ensureReviewVariants({ ...detailReview });
            await onUpdateReview({
              ...detailReview,
              variants: [...existingVariants, newVariant],
            });
            setShowAddVariantModal(false);
          }}
        />
      )}

      {showCompareModal && (
        <CompareModal
          reviews={reviews}
          preselectCarId={compareCarId}
          onClose={() => setShowCompareModal(false)}
        />
      )}
    </section>
  );
}
