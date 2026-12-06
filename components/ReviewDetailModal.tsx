'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { FALLBACK_IMAGE, hydrateReviewDefaults } from '@/lib/default-data';
import { readAndCompressImageFile } from '@/lib/image-upload';
import { useDialogA11y } from '@/lib/use-dialog-a11y';
import {
  buildMonthlyPricesForYear,
  buildMonthlySalesForYear,
  COUNTRIES,
  ENGINES,
  ensureReviewVariants,
  getActiveVariant,
  SEGMENTS,
} from '@/lib/review-helpers';
import type { CarReview, CarVariant } from '@/lib/types';
import { PriceChartSVG, SalesChartSVG } from './VehicleCharts';

interface ReviewDetailModalProps {
  review: CarReview;
  onClose: () => void;
  onUpdateReview: (updated: CarReview) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onOpenCompare: (carId: string) => void;
  onOpenAddVariant: () => void;
}

export default function ReviewDetailModal({
  review,
  onClose,
  onUpdateReview,
  onDeleteReview,
  onOpenCompare,
  onOpenAddVariant,
}: ReviewDetailModalProps) {
  const hydrated = hydrateReviewDefaults(review, { seed: false });
  const variants = ensureReviewVariants(hydrated);

  const [variantIdx, setVariantIdx] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [priceYearChoice, setPriceYearChoice] = useState('all');
  const [salesYearChoice, setSalesYearChoice] = useState('all');
  const dialogProps = useDialogA11y();

  const safeIdx = variantIdx >= 0 && variantIdx < variants.length ? variantIdx : 0;
  const activeVar = getActiveVariant(hydrated, safeIdx);

  // Inline Edit Draft State (avoid materializing UI fallback labels like 'Đang cập nhật')
  const [draft, setDraft] = useState({
    name: hydrated.name,
    segment: hydrated.segment,
    country: hydrated.country || '',
    year: String(hydrated.year),
    score: String(activeVar.score),
    image: variants[safeIdx]?.image || review.image || '',
    hp: activeVar.hp,
    engine: activeVar.engine,
    drivetrain: activeVar.drivetrain,
    fuel: activeVar.fuel,
    price: activeVar.price,
    dimensions: hydrated.chassis?.dimensions || '',
    wheelbase: hydrated.chassis?.wheelbase || '',
    clearance: hydrated.chassis?.clearance || '',
    weight: hydrated.chassis?.weight || '',
    trunk: hydrated.chassis?.trunk || '',
    fuelCombined: activeVar.fuelDetail?.combined || activeVar.fuel || '',
    fuelUrban: activeVar.fuelDetail?.urban || '',
    fuelHighway: activeVar.fuelDetail?.highway || '',
    featuresText: (activeVar.features || []).join('\n'),
    prosText: (activeVar.pros || []).join('\n'),
    consText: (activeVar.cons || []).join('\n'),
    comment: activeVar.comment || '',
  });

  useEffect(() => {
    if (!isEditing) return;
    function onKeyDownCapture(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (confirm('Bạn đang chỉnh sửa dở. Hủy các thay đổi chưa lưu?')) {
          setIsEditing(false);
        }
      }
    }
    window.addEventListener('keydown', onKeyDownCapture, true);
    return () => window.removeEventListener('keydown', onKeyDownCapture, true);
  }, [isEditing]);

  function startEditMode() {
    setDraft({
      name: hydrated.name,
      segment: hydrated.segment,
      country: hydrated.country || '',
      year: String(hydrated.year),
      score: String(activeVar.score),
      image: variants[safeIdx]?.image || review.image || '',
      hp: activeVar.hp,
      engine: activeVar.engine,
      drivetrain: activeVar.drivetrain,
      fuel: activeVar.fuel,
      price: activeVar.price,
      dimensions: hydrated.chassis?.dimensions || '',
      wheelbase: hydrated.chassis?.wheelbase || '',
      clearance: hydrated.chassis?.clearance || '',
      weight: hydrated.chassis?.weight || '',
      trunk: hydrated.chassis?.trunk || '',
      fuelCombined: activeVar.fuelDetail?.combined || activeVar.fuel || '',
      fuelUrban: activeVar.fuelDetail?.urban || '',
      fuelHighway: activeVar.fuelDetail?.highway || '',
      featuresText: (activeVar.features || []).join('\n'),
      prosText: (activeVar.pros || []).join('\n'),
      consText: (activeVar.cons || []).join('\n'),
      comment: activeVar.comment || '',
    });
    setIsEditing(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImageFile(file);
      setDraft((prev) => ({ ...prev, image: dataUrl }));
    } catch {
      // Ignore invalid/oversized image
    }
  }

  async function saveInlineEdits() {
    const nextScore = Math.min(
      10,
      Math.max(1, parseFloat(draft.score) || hydrated.score)
    );
    const nextYear = parseInt(draft.year, 10) || hydrated.year;
    const features = draft.featuresText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const pros = draft.prosText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const cons = draft.consText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const nextVariants: CarVariant[] = variants.map((v, idx) => {
      if (idx !== safeIdx) return v;
      return {
        ...v,
        hp: draft.hp.trim() || v.hp,
        engine: draft.engine || v.engine,
        drivetrain: draft.drivetrain.trim() || v.drivetrain,
        fuel: draft.fuel.trim() || v.fuel,
        price: draft.price.trim() || v.price,
        image: draft.image.trim() || v.image,
        score: nextScore,
        features,
        pros,
        cons,
        comment: draft.comment.trim() || v.comment,
        fuelDetail: {
          combined: draft.fuelCombined.trim() || draft.fuel.trim(),
          urban: draft.fuelUrban.trim() || undefined,
          highway: draft.fuelHighway.trim() || undefined,
        },
      };
    });

    const updated: CarReview = {
      ...review,
      name: draft.name.trim() || review.name,
      segment: draft.segment || review.segment,
      country: draft.country.trim() || review.country,
      year: nextYear,
      chassis: {
        dimensions: draft.dimensions.trim() || undefined,
        wheelbase: draft.wheelbase.trim() || undefined,
        clearance: draft.clearance.trim() || undefined,
        weight: draft.weight.trim() || undefined,
        trunk: draft.trunk.trim() || undefined,
      },
      variants: nextVariants,
      ...(safeIdx === 0
        ? {
            image: draft.image.trim() || review.image,
            score: nextScore,
            hp: draft.hp.trim() || review.hp,
            engine: draft.engine || review.engine,
            drivetrain: draft.drivetrain.trim() || review.drivetrain,
            fuel: draft.fuel.trim() || review.fuel,
            price: draft.price.trim() || review.price,
            fuelDetail: {
              combined: draft.fuelCombined.trim() || draft.fuel.trim(),
              urban: draft.fuelUrban.trim() || undefined,
              highway: draft.fuelHighway.trim() || undefined,
            },
            features,
            pros,
            cons,
            comment: draft.comment.trim() || review.comment,
          }
        : {}),
    };

    await onUpdateReview(updated);
    setIsEditing(false);
  }

  async function handleDeleteVariant(idx: number) {
    if (variants.length <= 1) return;
    if (!confirm(`Bạn có chắc muốn xóa phiên bản "${variants[idx].name}"?`)) {
      return;
    }
    const nextVariants = variants.filter((_, i) => i !== idx);
    if (safeIdx >= nextVariants.length) {
      setVariantIdx(nextVariants.length - 1);
    }
    const primary = nextVariants[0];
    await onUpdateReview({
      ...review,
      variants: nextVariants,
      ...(idx === 0 && primary
        ? {
            price: primary.price || review.price,
            hp: primary.hp || review.hp,
            engine: primary.engine || review.engine,
            drivetrain: primary.drivetrain || review.drivetrain,
            fuel: primary.fuel || review.fuel,
            score: primary.score !== undefined ? primary.score : review.score,
            image: primary.image || review.image,
            features: primary.features || review.features,
            pros: primary.pros || review.pros,
            cons: primary.cons || review.cons,
            comment: primary.comment || review.comment,
            priceHistory: primary.priceHistory || review.priceHistory,
          }
        : {}),
    });
  }

  async function updateYearlyPrice(
    targetYear: number,
    field: 'priceMillion' | 'note',
    rawVal: string
  ) {
    const baseHist = activeVar.priceHistory;
    const nextHist = baseHist.map((h) => {
      if (Number(h.year) !== Number(targetYear)) return h;
      if (field === 'priceMillion') {
        const parsed = parseFloat(rawVal);
        return isNaN(parsed) || parsed < 0 ? h : { ...h, priceMillion: parsed };
      }
      return { ...h, note: rawVal };
    });

    const nextVariants = variants.map((v, idx) =>
      idx === safeIdx ? { ...v, priceHistory: nextHist } : v
    );
    await onUpdateReview({
      ...hydrated,
      variants: nextVariants,
      ...(safeIdx === 0 ? { priceHistory: nextHist } : {}),
    });
  }

  const [monthlyDrafts, setMonthlyDrafts] = useState<Record<string, string>>({});
  const monthlyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingMonthlyRef = useRef<CarReview | null>(null);
  const onUpdateReviewRef = useRef(onUpdateReview);

  useEffect(() => {
    onUpdateReviewRef.current = onUpdateReview;
  }, [onUpdateReview]);

  useEffect(() => {
    return () => {
      if (monthlyTimerRef.current) {
        clearTimeout(monthlyTimerRef.current);
      }
      if (pendingMonthlyRef.current) {
        void onUpdateReviewRef.current(pendingMonthlyRef.current).catch(() => {});
        pendingMonthlyRef.current = null;
      }
    };
  }, []);

  function updateMonthlyPrice(
    targetYear: number,
    monthIndex: number,
    rawVal: string
  ) {
    const draftKey = `${safeIdx}-${targetYear}-${monthIndex}`;
    setMonthlyDrafts((prev) => ({ ...prev, [draftKey]: rawVal }));

    const parsed = parseFloat(rawVal);
    if (isNaN(parsed) || parsed < 0) return;

    const monthly = buildMonthlyPricesForYear(activeVar, targetYear).map(
      (m, idx) => (idx === monthIndex ? { ...m, priceMillion: parsed } : m)
    );
    const avgYearMillion = Math.round(
      monthly.reduce((sum, m) => sum + (Number(m.priceMillion) || 0), 0) /
        Math.max(1, monthly.length)
    );

    const hasYear = activeVar.priceHistory.some(
      (h) => Number(h.year) === Number(targetYear)
    );
    const nextHist = hasYear
      ? activeVar.priceHistory.map((h) =>
          Number(h.year) === Number(targetYear)
            ? { ...h, priceMillion: avgYearMillion }
            : h
        )
      : [
          ...activeVar.priceHistory,
          {
            year: targetYear,
            priceMillion: avgYearMillion,
            note: `Trung bình năm ${targetYear}`,
          },
        ].sort((a, b) => a.year - b.year);

    const nextVariants = variants.map((v, idx) =>
      idx === safeIdx
        ? {
            ...v,
            priceHistory: nextHist,
            monthlyPrices: {
              ...(v.monthlyPrices || {}),
              [String(targetYear)]: monthly,
            },
          }
        : v
    );
    const nextReview: CarReview = {
      ...hydrated,
      variants: nextVariants,
      ...(safeIdx === 0 ? { priceHistory: nextHist } : {}),
    };
    pendingMonthlyRef.current = nextReview;

    if (monthlyTimerRef.current) {
      clearTimeout(monthlyTimerRef.current);
    }
    monthlyTimerRef.current = setTimeout(() => {
      const pending = pendingMonthlyRef.current;
      pendingMonthlyRef.current = null;
      monthlyTimerRef.current = null;
      if (pending) {
        void onUpdateReviewRef.current(pending)
          .then(() => {
            setMonthlyDrafts((prev) => {
              const next = { ...prev };
              delete next[draftKey];
              return next;
            });
          })
          .catch(() => {});
      }
    }, 450);
  }

  async function updateYearlySales(
    targetYear: number,
    field: 'units' | 'note',
    rawVal: string
  ) {
    const nextHist = (hydrated.salesHistory || []).map((h) => {
      if (Number(h.year) !== Number(targetYear)) return h;
      if (field === 'units') {
        const parsed = parseInt(rawVal, 10);
        return isNaN(parsed) || parsed < 0 ? h : { ...h, units: parsed };
      }
      return { ...h, note: rawVal };
    });
    await onUpdateReview({ ...hydrated, salesHistory: nextHist });
  }

  async function updateMonthlySales(
    targetYear: number,
    monthIndex: number,
    rawVal: string
  ) {
    const parsed = parseInt(rawVal, 10);
    if (isNaN(parsed) || parsed < 0) return;
    const monthly = buildMonthlySalesForYear(hydrated, targetYear).map(
      (m, idx) => (idx === monthIndex ? { ...m, units: parsed } : m)
    );
    await onUpdateReview({
      ...hydrated,
      monthlySales: {
        ...(hydrated.monthlySales || {}),
        [String(targetYear)]: monthly,
      },
    });
  }

  const priceYearsDesc = [
    ...new Set(activeVar.priceHistory.map((h) => h.year)),
  ].sort((a, b) => b - a);
  const salesYearsDesc = [
    ...new Set((hydrated.salesHistory || []).map((h) => h.year)),
  ].sort((a, b) => b - a);

  const selectedPriceYear =
    priceYearChoice === 'all' ? null : Number(priceYearChoice);
  const monthlyPrices = selectedPriceYear
    ? buildMonthlyPricesForYear(activeVar, selectedPriceYear)
    : [];

  const selectedSalesYear =
    salesYearChoice === 'all' ? null : Number(salesYearChoice);
  const monthlySales = selectedSalesYear
    ? buildMonthlySalesForYear(hydrated, selectedSalesYear)
    : [];

  const ch = hydrated.chassis || {};
  const fd = activeVar.fuelDetail || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isEditing) onClose();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl"
      >
        {/* Cover Header */}
        <div className="relative h-56 sm:h-72 w-full overflow-hidden">
          <Image
            src={
              (isEditing ? draft.image : activeVar.image) ||
              hydrated.image ||
              FALLBACK_IMAGE
            }
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = FALLBACK_IMAGE;
            }}
            alt={hydrated.name}
            fill
            sizes="(max-width: 768px) 100vw, 896px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-matte-900/45 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/65 hover:bg-sport-orange text-white flex items-center justify-center transition-colors backdrop-blur-md border border-white/15"
            aria-label="Đóng"
          >
            <i className="fa-solid fa-xmark" />
          </button>

          <div className="absolute bottom-4 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-1 rounded-lg bg-sport-cyan text-matte-950 text-xs font-extrabold uppercase">
                  {hydrated.segment}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-sport-orange text-white text-xs font-bold">
                  {activeVar.engine}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-matte-950 text-xs font-extrabold">
                  {hydrated.country || 'Việt Nam'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-black/70 border border-white/15 text-white text-xs font-mono font-bold">
                  Đời {hydrated.year}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                {hydrated.name} ({activeVar.name})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={startEditMode}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-matte-850/90 hover:bg-sport-cyan hover:text-matte-950 text-sport-cyanBright border border-sport-cyan/40 text-xs sm:text-sm font-bold transition-all backdrop-blur-md"
                >
                  <i className="fa-solid fa-pen-to-square" />
                  <span>Chỉnh sửa</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={saveInlineEdits}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-matte-950 text-xs sm:text-sm font-extrabold shadow-lg transition-all"
                  >
                    <i className="fa-solid fa-floppy-disk" />
                    <span>Lưu thay đổi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-matte-800 hover:bg-matte-700 text-gray-200 border border-white/15 text-xs sm:text-sm font-bold transition-all"
                  >
                    <i className="fa-solid fa-xmark" />
                    <span>Hủy</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCompare(hydrated.id);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sport-orange hover:bg-sport-orangeHover text-white text-xs sm:text-sm font-bold shadow-glow-orange transition-all"
              >
                <i className="fa-solid fa-code-compare" />
                <span>So sánh năm / phiên bản</span>
              </button>
              <div className="px-3.5 py-2 rounded-xl bg-matte-950/90 border border-sport-cyan/50 text-center">
                <span className="text-xl font-extrabold font-mono text-sport-cyanBright">
                  {Number(activeVar.score).toFixed(1)}
                </span>
                <span className="text-xs text-gray-400 font-mono">/10</span>
              </div>
            </div>
          </div>
        </div>

        {/* Detail Body */}
        <div className="p-6 space-y-6">
          {/* Inline Basic Info Edit Bar */}
          {isEditing && (
            <div className="rounded-2xl bg-sport-cyan/5 border border-sport-cyan/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2">
                  <i className="fa-solid fa-sliders" />
                  <span>Đang chỉnh sửa trực tiếp thông tin xe</span>
                </p>
                <span className="text-[11px] text-gray-400">
                  Chỉnh xong bấm &quot;Lưu thay đổi&quot;
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Tên mẫu xe
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, name: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Phân khúc
                  </label>
                  <select
                    value={draft.segment}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, segment: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                  >
                    {SEGMENTS.filter((s) => s !== 'Tất cả').map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Quốc gia SX
                  </label>
                  <select
                    value={draft.country}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, country: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                  >
                    {COUNTRIES.filter((c) => c !== 'Tất cả').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Năm SX
                  </label>
                  <input
                    type="number"
                    min={1990}
                    max={2030}
                    value={draft.year}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, year: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Điểm (1-10)
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={1}
                    max={10}
                    value={draft.score}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, score: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                    Ảnh riêng của phiên bản (URL hoặc chọn file từ máy)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={draft.image}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, image: e.target.value }))
                      }
                      placeholder="Dán link ảnh hoặc chọn file ảnh bên cạnh..."
                      className="flex-1 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-sport-cyan"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-matte-800 hover:bg-sport-cyan hover:text-matte-950 text-sport-cyanBright border border-sport-cyan/40 text-xs font-bold cursor-pointer transition-colors shrink-0">
                      <i className="fa-solid fa-upload" />
                      <span>Chọn file ảnh</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Variants Selector Bar */}
          <div className="rounded-2xl bg-matte-850 border border-white/10 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-layer-group text-sport-orange" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Chọn Phiên Bản
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-gray-300">
                  {variants.length} phiên bản
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenAddVariant}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/40 text-xs font-bold transition-all w-fit"
              >
                <i className="fa-solid fa-plus" />
                <span>Thêm phiên bản để viết review</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {variants.map((v, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <div
                    key={`${v.name}-${idx}`}
                    className={`inline-flex items-center rounded-xl border transition-all ${
                      isActive
                        ? 'bg-sport-orange border-sport-orange text-white shadow-glow-orange'
                        : 'bg-matte-900 border-white/10 text-gray-300 hover:border-white/30'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setVariantIdx(idx);
                        setIsEditing(false);
                        setPriceYearChoice('all');
                        setSalesYearChoice('all');
                      }}
                      className="px-3.5 py-1.5 text-xs font-bold flex items-center gap-2"
                    >
                      <span>{v.name}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          isActive ? 'text-white/90' : 'text-sport-cyanBright'
                        }`}
                      >
                        {v.price}
                      </span>
                    </button>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteVariant(idx)}
                        title="Xóa phiên bản này"
                        className={`pr-2.5 pl-1 py-1.5 text-[10px] ${
                          isActive
                            ? 'text-white/80 hover:text-white'
                            : 'text-gray-500 hover:text-red-400'
                        }`}
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Telemetry Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {isEditing ? (
              <>
                <div className="p-3 rounded-xl bg-matte-850 border border-sport-cyan/30">
                  <label className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
                    Công suất
                  </label>
                  <input
                    type="text"
                    value={draft.hp}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, hp: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-matte-900 border border-white/15 text-xs font-mono font-bold text-sport-orange focus:outline-none"
                  />
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-sport-cyan/30">
                  <label className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
                    Động cơ
                  </label>
                  <select
                    value={draft.engine}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, engine: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
                  >
                    {ENGINES.filter((en) => en !== 'Tất cả').map((en) => (
                      <option key={en} value={en}>
                        {en}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-sport-cyan/30">
                  <label className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
                    Dẫn động
                  </label>
                  <input
                    type="text"
                    value={draft.drivetrain}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, drivetrain: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
                  />
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-sport-cyan/30">
                  <label className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
                    Tiêu thụ
                  </label>
                  <input
                    type="text"
                    value={draft.fuel}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, fuel: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-matte-900 border border-white/15 text-xs font-mono font-bold text-emerald-400 focus:outline-none"
                  />
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-sport-cyan/30 col-span-2 sm:col-span-1">
                  <label className="text-[10px] uppercase tracking-wider text-gray-400 block mb-1">
                    Giá tham khảo
                  </label>
                  <input
                    type="text"
                    value={draft.price}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, price: e.target.value }))
                    }
                    className="w-full px-2 py-1 rounded bg-matte-900 border border-white/15 text-xs font-mono font-bold text-sport-cyanBright focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-matte-850 border border-white/5">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Công suất
                  </p>
                  <p className="text-sm font-extrabold font-mono text-sport-orange mt-1">
                    {activeVar.hp}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-white/5">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Động cơ
                  </p>
                  <p className="text-sm font-bold text-white mt-1">
                    {activeVar.engine}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-white/5">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Dẫn động
                  </p>
                  <p className="text-sm font-bold text-white mt-1">
                    {activeVar.drivetrain}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-white/5">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Tiêu thụ
                  </p>
                  <p className="text-sm font-extrabold font-mono text-emerald-400 mt-1">
                    {activeVar.fuel}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-matte-850 border border-white/5 col-span-2 sm:col-span-1">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400">
                    Giá tham khảo
                  </p>
                  <p className="text-sm font-extrabold font-mono text-sport-cyanBright mt-1">
                    {activeVar.price}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Price History Chart & Table */}
          <div className="rounded-2xl bg-matte-850 border border-white/10 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2">
                  <i className="fa-solid fa-chart-line" />
                  <span>
                    {selectedPriceYear
                      ? `Biểu Đồ Giá ${activeVar.name} Năm ${selectedPriceYear} (12 Tháng)`
                      : `Bảng Giá Từng Năm — ${activeVar.name}`}
                  </span>
                </h3>
                <span className="text-xs text-gray-400">
                  Đơn vị: Triệu VNĐ (Giá niêm yết &amp; ưu đãi tham khảo)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400 font-semibold whitespace-nowrap">
                  Xem biểu đồ:
                </label>
                <select
                  value={priceYearChoice}
                  onChange={(e) => setPriceYearChoice(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-matte-900 border border-sport-cyan/40 text-xs font-bold text-white focus:outline-none focus:border-sport-cyan"
                >
                  <option value="all">
                    Tất cả các năm ({priceYearsDesc[priceYearsDesc.length - 1]} -{' '}
                    {priceYearsDesc[0]})
                  </option>
                  {priceYearsDesc.map((y) => (
                    <option key={y} value={String(y)}>
                      Trong năm {y} (12 tháng)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 bg-matte-900/90 rounded-xl border border-white/5 p-4">
                {selectedPriceYear ? (
                  <PriceChartSVG pointsData={monthlyPrices} isMonthly />
                ) : (
                  <PriceChartSVG pointsData={activeVar.priceHistory} />
                )}
              </div>
              <div className="lg:col-span-5 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-gray-400 uppercase">
                      <th className="py-2 px-2.5">Năm</th>
                      <th className="py-2 px-2.5">Giá bán</th>
                      <th className="py-2 px-2.5">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {selectedPriceYear ? (
                      <tr>
                        <td colSpan={3} className="p-0">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                            {monthlyPrices.map((m, idx) => (
                              <div
                                key={m.label}
                                className="p-2 rounded-lg bg-matte-900 border border-white/10 flex items-center justify-between gap-1.5"
                                title={m.note}
                              >
                                <span className="font-mono text-[11px] font-bold text-gray-400">
                                  {m.label}
                                </span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step={1}
                                    min={1}
                                    value={
                                      monthlyDrafts[
                                        `${safeIdx}-${selectedPriceYear}-${idx}`
                                      ] ?? m.priceMillion
                                    }
                                    onChange={(e) =>
                                      updateMonthlyPrice(
                                        selectedPriceYear,
                                        idx,
                                        e.target.value
                                      )
                                    }
                                    className="w-16 px-1.5 py-1 rounded bg-matte-850 border border-sport-orange/40 text-right font-mono text-xs font-bold text-sport-orange focus:outline-none focus:border-sport-cyan"
                                  />
                                  <span className="text-[10px] text-gray-500">
                                    tr
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] text-gray-400 mt-2 flex items-center gap-1.5">
                            <i className="fa-solid fa-wand-magic-sparkles text-sport-cyanBright" />
                            <span>
                              Nhập giá mới từng tháng để cập nhật biểu đồ trực tiếp
                              (tự động lưu).
                            </span>
                          </p>
                        </td>
                      </tr>
                    ) : (
                      [...activeVar.priceHistory]
                        .sort((a, b) => b.year - a.year)
                        .map((h) => (
                          <tr key={h.year} className="hover:bg-white/5">
                            <td className="py-2.5 px-2.5 font-mono font-bold text-white">
                              {h.year}
                            </td>
                            <td className="py-2.5 px-2.5 font-mono font-bold text-sport-cyanBright">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step={1}
                                  min={1}
                                  value={h.priceMillion}
                                  onChange={(e) =>
                                    updateYearlyPrice(
                                      h.year,
                                      'priceMillion',
                                      e.target.value
                                    )
                                  }
                                  className="w-20 px-2 py-1 rounded-lg bg-matte-900 border border-sport-cyan/50 text-xs font-mono font-bold text-sport-cyanBright focus:outline-none focus:border-sport-cyan"
                                />
                              ) : (
                                `${h.priceMillion} tr`
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-gray-300">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={h.note || ''}
                                  onChange={(e) =>
                                    updateYearlyPrice(
                                      h.year,
                                      'note',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2 py-1 rounded-lg bg-matte-900 border border-white/15 text-xs text-gray-200 focus:outline-none focus:border-sport-cyan"
                                />
                              ) : (
                                h.note || '-'
                              )}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Sales History Chart & Table */}
          <div className="rounded-2xl bg-matte-850 border border-white/10 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-sport-orange flex items-center gap-2">
                  <i className="fa-solid fa-chart-column" />
                  <span>
                    {selectedSalesYear
                      ? `Biểu Đồ Doanh Số Năm ${selectedSalesYear} (12 Tháng)`
                      : 'Bảng Doanh Số Theo Từng Năm & Biểu Đồ'}
                  </span>
                </h3>
                <span className="text-xs text-gray-400">
                  Đơn vị: Xe bán ra tại thị trường (tham khảo)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400 font-semibold whitespace-nowrap">
                  Xem doanh số:
                </label>
                <select
                  value={salesYearChoice}
                  onChange={(e) => setSalesYearChoice(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-matte-900 border border-sport-orange/40 text-xs font-bold text-white focus:outline-none focus:border-sport-orange"
                >
                  <option value="all">
                    Tất cả các năm ({salesYearsDesc[salesYearsDesc.length - 1]} -{' '}
                    {salesYearsDesc[0]})
                  </option>
                  {salesYearsDesc.map((y) => (
                    <option key={y} value={String(y)}>
                      Trong năm {y} (12 tháng)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 bg-matte-900/90 rounded-xl border border-white/5 p-4">
                {selectedSalesYear ? (
                  <SalesChartSVG pointsData={monthlySales} isMonthly />
                ) : (
                  <SalesChartSVG pointsData={hydrated.salesHistory || []} />
                )}
              </div>
              <div className="lg:col-span-5 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-gray-400 uppercase">
                      <th className="py-2 px-2.5">Năm</th>
                      <th className="py-2 px-2.5">Doanh số</th>
                      <th className="py-2 px-2.5">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {selectedSalesYear ? (
                      <tr>
                        <td colSpan={3} className="p-0">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                            {monthlySales.map((m, idx) => (
                              <div
                                key={m.label}
                                className="p-2 rounded-lg bg-matte-900 border border-white/10 flex items-center justify-between gap-1.5"
                              >
                                <span className="font-mono text-[11px] font-bold text-gray-400">
                                  {m.label}
                                </span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step={10}
                                    min={0}
                                    value={m.units}
                                    onChange={(e) =>
                                      updateMonthlySales(
                                        selectedSalesYear,
                                        idx,
                                        e.target.value
                                      )
                                    }
                                    className="w-16 px-1.5 py-1 rounded bg-matte-850 border border-sport-cyan/40 text-right font-mono text-xs font-bold text-sport-cyanBright focus:outline-none"
                                  />
                                  <span className="text-[10px] text-gray-500">
                                    xe
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      [...(hydrated.salesHistory || [])]
                        .sort((a, b) => b.year - a.year)
                        .map((h) => (
                          <tr key={h.year} className="hover:bg-white/5">
                            <td className="py-2.5 px-2.5 font-mono font-bold text-white">
                              {h.year}
                            </td>
                            <td className="py-2.5 px-2.5 font-mono font-bold text-sport-orange">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step={10}
                                  min={0}
                                  value={h.units}
                                  onChange={(e) =>
                                    updateYearlySales(
                                      h.year,
                                      'units',
                                      e.target.value
                                    )
                                  }
                                  className="w-24 px-2 py-1 rounded-lg bg-matte-900 border border-sport-orange/50 text-xs font-mono font-bold text-sport-orange focus:outline-none"
                                />
                              ) : (
                                `${Number(h.units).toLocaleString('vi-VN')} xe`
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-gray-300">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={h.note || ''}
                                  onChange={(e) =>
                                    updateYearlySales(
                                      h.year,
                                      'note',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2 py-1 rounded-lg bg-matte-900 border border-white/15 text-xs text-gray-200 focus:outline-none"
                                />
                              ) : (
                                h.note || '-'
                              )}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Chassis Dimensions & Fuel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-matte-850 border border-white/10 p-5">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-sport-orange flex items-center gap-2 mb-3">
                <i className="fa-solid fa-ruler-combined" />
                <span>Bảng Chiều Dài Khung Gầm &amp; Kích Thước</span>
              </h3>
              <table className="w-full text-xs sm:text-sm">
                <tbody className="divide-y divide-white/5">
                  <tr>
                    <td className="py-2 text-gray-400">Quốc gia sản xuất</td>
                    <td className="py-2 text-right font-bold text-emerald-400">
                      {hydrated.country || 'Việt Nam'}
                    </td>
                  </tr>
                  {(
                    [
                      ['dimensions', 'Dài x Rộng x Cao', ch.dimensions],
                      ['wheelbase', 'Chiều dài cơ sở (Wheelbase)', ch.wheelbase],
                      ['clearance', 'Khoảng sáng gầm xe', ch.clearance],
                      ['weight', 'Trọng lượng không tải', ch.weight],
                      ['trunk', 'Dung tích khoang hành lý', ch.trunk],
                    ] as const
                  ).map(([key, label, val]) => (
                    <tr key={key}>
                      <td className="py-2 text-gray-400">{label}</td>
                      <td className="py-2 text-right font-mono font-bold text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            value={draft[key]}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, [key]: e.target.value }))
                            }
                            className="w-44 sm:w-52 px-2.5 py-1 rounded bg-matte-900 border border-sport-orange/40 text-right text-xs font-mono text-white focus:outline-none focus:border-sport-orange"
                          />
                        ) : (
                          val || 'Đang cập nhật'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-matte-850 border border-white/10 p-5 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2 mb-3">
                  <i className="fa-solid fa-gas-pump" />
                  <span>Tiêu Thụ Nhiên Liệu &amp; Dẫn Động</span>
                </h3>
                {isEditing ? (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-sport-cyan/30">
                      <label className="text-[10px] uppercase text-gray-400 block mb-1">
                        Hỗn hợp
                      </label>
                      <input
                        type="text"
                        value={draft.fuelCombined}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, fuelCombined: e.target.value }))
                        }
                        className="w-full px-2 py-1 rounded bg-matte-850 border border-white/15 font-mono text-xs font-bold text-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-white/5">
                      <p className="text-[10px] uppercase text-gray-400">
                        Hệ dẫn động
                      </p>
                      <p className="font-bold text-white mt-1 text-xs">
                        {draft.drivetrain}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-sport-cyan/30">
                      <label className="text-[10px] uppercase text-gray-400 block mb-1">
                        Trong đô thị
                      </label>
                      <input
                        type="text"
                        value={draft.fuelUrban}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, fuelUrban: e.target.value }))
                        }
                        className="w-full px-2 py-1 rounded bg-matte-850 border border-white/15 font-mono text-xs font-bold text-gray-200 focus:outline-none"
                      />
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-sport-cyan/30">
                      <label className="text-[10px] uppercase text-gray-400 block mb-1">
                        Ngoài đô thị / Cao tốc
                      </label>
                      <input
                        type="text"
                        value={draft.fuelHighway}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, fuelHighway: e.target.value }))
                        }
                        className="w-full px-2 py-1 rounded bg-matte-850 border border-white/15 font-mono text-xs font-bold text-gray-200 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-white/5">
                      <p className="text-[10px] uppercase text-gray-400">
                        Hỗn hợp
                      </p>
                      <p className="font-mono font-bold text-emerald-400 mt-0.5">
                        {fd.combined || activeVar.fuel || 'N/A'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-white/5">
                      <p className="text-[10px] uppercase text-gray-400">
                        Hệ dẫn động
                      </p>
                      <p className="font-bold text-white mt-0.5">
                        {activeVar.drivetrain}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-white/5">
                      <p className="text-[10px] uppercase text-gray-400">
                        Trong đô thị
                      </p>
                      <p className="font-mono font-bold text-gray-200 mt-0.5">
                        {fd.urban || 'Đang cập nhật'}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-matte-900 border border-white/5">
                      <p className="text-[10px] uppercase text-gray-400">
                        Ngoài đô thị / Cao tốc
                      </p>
                      <p className="font-mono font-bold text-gray-200 mt-0.5">
                        {fd.highway || 'Đang cập nhật'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-2.5">
                  <i className="fa-solid fa-bolt text-amber-400" />
                  <span>Đặc Điểm Nổi Bật</span>
                </h3>
                {isEditing ? (
                  <textarea
                    rows={3}
                    value={draft.featuresText}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, featuresText: e.target.value }))
                    }
                    placeholder="Mỗi đặc điểm 1 dòng"
                    className="w-full px-3 py-2 rounded-xl bg-matte-900 border border-sport-cyan/30 text-xs text-gray-200 focus:outline-none"
                  />
                ) : (
                  <ul className="space-y-1.5 text-xs text-gray-300">
                    {(activeVar.features.length
                      ? activeVar.features
                      : ['Chưa có thông tin đặc điểm nổi bật']
                    ).map((f, i) => (
                      <li key={`${i}-${f.slice(0, 16)}`} className="flex items-start gap-2">
                        <i className="fa-solid fa-angle-right text-sport-orange mt-1 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Pros & Cons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 mb-2.5">
                <i className="fa-solid fa-circle-plus" />
                <span>Ưu điểm</span>
              </h4>
              {isEditing ? (
                <textarea
                  rows={3}
                  value={draft.prosText}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, prosText: e.target.value }))
                  }
                  placeholder="Mỗi ưu điểm 1 dòng"
                  className="w-full px-3 py-2 rounded-xl bg-matte-900 border border-emerald-500/30 text-xs text-gray-200 focus:outline-none"
                />
              ) : (
                <ul className="space-y-1.5 text-xs sm:text-sm text-gray-200">
                  {(activeVar.pros || []).map((p, i) => (
                    <li key={`${i}-${p.slice(0, 16)}`} className="flex items-start gap-2">
                      <i className="fa-solid fa-check text-emerald-400 mt-1 shrink-0" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5 mb-2.5">
                <i className="fa-solid fa-circle-minus" />
                <span>Nhược điểm</span>
              </h4>
              {isEditing ? (
                <textarea
                  rows={3}
                  value={draft.consText}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, consText: e.target.value }))
                  }
                  placeholder="Mỗi nhược điểm 1 dòng"
                  className="w-full px-3 py-2 rounded-xl bg-matte-900 border border-rose-500/30 text-xs text-gray-200 focus:outline-none"
                />
              ) : (
                <ul className="space-y-1.5 text-xs sm:text-sm text-gray-200">
                  {(activeVar.cons || []).map((c, i) => (
                    <li key={`${i}-${c.slice(0, 16)}`} className="flex items-start gap-2">
                      <i className="fa-solid fa-xmark text-rose-400 mt-1 shrink-0" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Driving Experience */}
          <div className="rounded-2xl bg-matte-850 border border-white/10 p-5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400 flex items-center gap-2 mb-2">
              <i className="fa-solid fa-steering-wheel text-sport-cyanBright" />
              <span>Nhận Xét Trải Nghiệm Lái Thực Tế</span>
            </h3>
            {isEditing ? (
              <textarea
                rows={3}
                value={draft.comment}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, comment: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-matte-900 border border-sport-cyan/30 text-sm text-gray-200 focus:outline-none"
              />
            ) : (
              <p className="text-sm text-gray-200 leading-relaxed">
                {activeVar.comment}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onDeleteReview(hydrated.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 text-xs font-bold transition-all"
            >
              <i className="fa-solid fa-trash-can" />
              <span>Xóa bài review</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-matte-800 hover:bg-matte-700 text-white text-sm font-semibold border border-white/10"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
