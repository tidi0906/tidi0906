'use client';

import Image from 'next/image';
import { useState } from 'react';
import { FALLBACK_IMAGE, hydrateReviewDefaults } from '@/lib/default-data';
import { readAndCompressImageFile } from '@/lib/image-upload';
import { useDialogA11y } from '@/lib/use-dialog-a11y';
import {
  COUNTRIES,
  DEFAULT_NEW_CAR_PRICE_MILLION,
  DRIVETRAINS,
  ENGINES,
  getAllVariantOptions,
  parsePriceHistoryInput,
  parsePriceToMillion,
  SEGMENTS,
} from '@/lib/review-helpers';
import type { CarReview, CarVariant } from '@/lib/types';

export function AddReviewModal({
  onClose,
  onCreateReview,
}: {
  onClose: () => void;
  onCreateReview: (rev: CarReview) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [year, setYear] = useState('2025');
  const [segment, setSegment] = useState('Sedan hạng A');
  const [engine, setEngine] = useState('1.5L');
  const [country, setCountry] = useState('Việt Nam');
  const [score, setScore] = useState('8.8');
  const [image, setImage] = useState('');
  const [hp, setHp] = useState('');
  const [drivetrain, setDrivetrain] = useState('FWD (Cầu trước)');
  const [fuel, setFuel] = useState('');
  const [price, setPrice] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [wheelbase, setWheelbase] = useState('');
  const [clearance, setClearance] = useState('');
  const [priceHistoryRaw, setPriceHistoryRaw] = useState('');
  const [featuresRaw, setFeaturesRaw] = useState('');
  const [prosRaw, setProsRaw] = useState('');
  const [consRaw, setConsRaw] = useState('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const dialogProps = useDialogA11y();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const yr = parseInt(year, 10) || 2025;
    const sc = Math.min(10, Math.max(1, parseFloat(score) || 8.0));
    const pros = prosRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cons = consRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newReview = hydrateReviewDefaults({
      id: `rev-${Date.now()}`,
      name: name.trim(),
      year: yr,
      segment,
      engine,
      country,
      score: sc,
      image: image.trim() || FALLBACK_IMAGE,
      hp: hp.trim(),
      drivetrain,
      fuel: fuel.trim(),
      price: price.trim(),
      chassis: {
        dimensions: dimensions.trim() || 'Đang cập nhật',
        wheelbase: wheelbase.trim() || 'Đang cập nhật',
        clearance: clearance.trim() || 'Đang cập nhật',
        weight: 'Đang cập nhật',
        trunk: 'Đang cập nhật',
      },
      fuelDetail: {
        combined: fuel.trim(),
        urban: 'Đang cập nhật',
        highway: 'Đang cập nhật',
      },
      features: featuresRaw.trim()
        ? featuresRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['Trang bị tiêu chuẩn theo phân khúc'],
      priceHistory: parsePriceHistoryInput(priceHistoryRaw.trim(), yr, price.trim()),
      variants: [
        {
          name: `${yr} Tiêu chuẩn`,
          price: price.trim(),
          hp: hp.trim(),
          engine,
          drivetrain: drivetrain.split(' ')[0],
          fuel: fuel.trim(),
          highlight: featuresRaw.trim() || 'Phiên bản tiêu chuẩn',
        },
      ],
      pros,
      cons,
      comment: comment.trim(),
    });

    try {
      await onCreateReview(newReview);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể lưu bài review.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl p-6"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sport-cyan/20 text-sport-cyanBright flex items-center justify-center">
              <i className="fa-solid fa-pen-nib" />
            </div>
            <h2 className="text-lg font-extrabold text-white">
              Viết Bài Review Xe Mới
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Tên mẫu xe *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Honda Civic RS"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Năm SX *
              </label>
              <input
                type="number"
                min={1990}
                max={2030}
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Phân khúc *
              </label>
              <select
                required
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {SEGMENTS.filter((s) => s !== 'Tất cả').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Động cơ *
              </label>
              <select
                required
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {ENGINES.filter((en) => en !== 'Tất cả').map((en) => (
                  <option key={en} value={en}>
                    {en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Quốc gia SX *
              </label>
              <select
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {COUNTRIES.filter((c) => c !== 'Tất cả').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Điểm (1 - 10) *
              </label>
              <input
                type="number"
                step={0.1}
                min={1}
                max={10}
                required
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Link ảnh xe (URL)
            </label>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://images.unsplash.com/photo-..."
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Công suất (HP) *
              </label>
              <input
                type="text"
                required
                value={hp}
                onChange={(e) => setHp(e.target.value)}
                placeholder="VD: 176 HP"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Dẫn động *
              </label>
              <select
                required
                value={drivetrain}
                onChange={(e) => setDrivetrain(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {DRIVETRAINS.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Tiêu thụ nhiên liệu *
              </label>
              <input
                type="text"
                required
                value={fuel}
                onChange={(e) => setFuel(e.target.value)}
                placeholder="VD: 6.2L/100km"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Giá tham khảo *
              </label>
              <input
                type="text"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="VD: 789 triệu"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Dài x Rộng x Cao
              </label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="VD: 4.678 x 1.802 x 1.415 mm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Chiều dài cơ sở
              </label>
              <input
                type="text"
                value={wheelbase}
                onChange={(e) => setWheelbase(e.target.value)}
                placeholder="VD: 2.735 mm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Khoảng sáng gầm
              </label>
              <input
                type="text"
                value={clearance}
                onChange={(e) => setClearance(e.target.value)}
                placeholder="VD: 134 mm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Giá theo từng năm (triệu VNĐ, cách nhau bởi dấu phẩy)
            </label>
            <input
              type="text"
              value={priceHistoryRaw}
              onChange={(e) => setPriceHistoryRaw(e.target.value)}
              placeholder="VD: 2023:730, 2024:750, 2025:789 (để trống sẽ tự tạo theo giá tham khảo)"
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Đặc điểm nổi bật (cách nhau bằng dấu phẩy)
            </label>
            <input
              type="text"
              value={featuresRaw}
              onChange={(e) => setFeaturesRaw(e.target.value)}
              placeholder="Gói an toàn ADAS, Màn hình 10.2 inch, Phanh tay điện tử"
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                Ưu điểm (cách nhau bằng dấu phẩy) *
              </label>
              <textarea
                rows={2}
                required
                value={prosRaw}
                onChange={(e) => setProsRaw(e.target.value)}
                placeholder="Vô lăng chính xác, Cách âm tốt, Tăng tốc mượt"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-emerald-500/20 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-rose-400 mb-1.5">
                Nhược điểm (cách nhau bằng dấu phẩy) *
              </label>
              <textarea
                rows={2}
                required
                value={consRaw}
                onChange={(e) => setConsRaw(e.target.value)}
                placeholder="Chi phí bảo dưỡng cao, Hàng ghế sau hơi chật"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-rose-500/20 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-rose-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Nhận xét trải nghiệm lái thực tế *
            </label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ cảm giác chân ga, độ đầm chắc ở tốc độ cao, khả năng vào cua..."
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
            />
          </div>

          {submitError && (
            <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {submitError}
            </div>
          )}
          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-matte-800 hover:bg-matte-700 disabled:opacity-50 text-gray-300 text-sm font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sport-cyan to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 disabled:opacity-50 text-matte-950 text-sm font-extrabold shadow-glow-cyan"
            >
              {isSubmitting ? 'Đang lưu...' : 'Đăng Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddVariantModal({
  review,
  onClose,
  onAddVariant,
}: {
  review: CarReview;
  onClose: () => void;
  onAddVariant: (variant: CarVariant) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [score, setScore] = useState('8.8');
  const [price, setPrice] = useState('');
  const [hp, setHp] = useState(review.hp || '');
  const [engine, setEngine] = useState(review.engine || '1.5L');
  const [drivetrain, setDrivetrain] = useState('FWD (Cầu trước)');
  const [fuel, setFuel] = useState(review.fuel || '');
  const [featuresRaw, setFeaturesRaw] = useState('');
  const [image, setImage] = useState('');
  const [prosRaw, setProsRaw] = useState('');
  const [consRaw, setConsRaw] = useState('');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const dialogProps = useDialogA11y();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImageFile(file);
      setImage(dataUrl);
    } catch {
      // Ignore invalid/oversized image
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    const vScore = Math.min(10, Math.max(1, parseFloat(score) || 8.5));
    const baseMillion = parsePriceToMillion(
      price,
      DEFAULT_NEW_CAR_PRICE_MILLION
    );

    const newVariant: CarVariant = {
      name: name.trim(),
      price: price.trim(),
      hp: hp.trim(),
      engine,
      drivetrain,
      fuel: fuel.trim(),
      image: image.trim() || review.image || FALLBACK_IMAGE,
      score: vScore,
      highlight: featuresRaw.trim() || `Phiên bản ${name.trim()}`,
      features: featuresRaw.trim()
        ? featuresRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [`Trang bị riêng của phiên bản ${name.trim()}`],
      pros: prosRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      cons: consRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      comment: comment.trim(),
      priceHistory: [
        {
          year: review.year - 1,
          priceMillion: baseMillion + 10,
          note: 'Giá phiên bản năm trước',
        },
        {
          year: review.year,
          priceMillion: baseMillion,
          note: `Giá niêm yết bản ${name.trim()}`,
        },
      ],
      fuelDetail: {
        combined: fuel.trim(),
        urban: 'Đang cập nhật',
        highway: 'Đang cập nhật',
      },
    };

    try {
      await onAddVariant(newVariant);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể lưu phiên bản.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl p-6"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sport-orange/20 text-sport-orange flex items-center justify-center">
              <i className="fa-solid fa-layer-group" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Thêm Phiên Bản &amp; Viết Review Riêng
              </h2>
              <p className="text-xs text-gray-400">
                Mẫu xe: {review.name} ({review.segment})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-white"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Tên phiên bản *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: 1.5L e:HEV RS hoặc 2.0L Signature AWD"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Điểm (1 - 10) *
              </label>
              <input
                type="number"
                step={0.1}
                min={1}
                max={10}
                required
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Giá tham khảo *
              </label>
              <input
                type="text"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="VD: 629 triệu"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Công suất (HP) *
              </label>
              <input
                type="text"
                required
                value={hp}
                onChange={(e) => setHp(e.target.value)}
                placeholder="VD: 154 HP"
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Động cơ *
              </label>
              <select
                required
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {ENGINES.filter((en) => en !== 'Tất cả').map((en) => (
                  <option key={en} value={en}>
                    {en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Dẫn động *
              </label>
              <select
                required
                value={drivetrain}
                onChange={(e) => setDrivetrain(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-cyan"
              >
                {DRIVETRAINS.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt.split(' ')[0]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Mức tiêu thụ nhiên liệu *
              </label>
              <input
                type="text"
                required
                value={fuel}
                onChange={(e) => setFuel(e.target.value)}
                placeholder="VD: 5.4L/100km"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Đặc điểm nổi bật (cách nhau bằng dấu phẩy)
              </label>
              <input
                type="text"
                value={featuresRaw}
                onChange={(e) => setFeaturesRaw(e.target.value)}
                placeholder="VD: 10 loa Bose, Camera 360, HUD kính lái"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Ảnh riêng của phiên bản (URL hoặc chọn file từ máy)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://images.unsplash.com/photo-... (để trống sẽ dùng ảnh mẫu xe)"
                className="flex-1 px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-matte-800 hover:bg-sport-cyan hover:text-matte-950 text-sport-cyanBright border border-sport-cyan/40 text-xs font-bold cursor-pointer transition-colors shrink-0">
                <i className="fa-solid fa-image" />
                <span>Chọn file ảnh</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
            </div>
            {image && (
              <div className="relative mt-2.5 h-28 w-48 overflow-hidden rounded-xl border border-white/15">
                <Image
                  src={image}
                  alt="Preview"
                  fill
                  sizes="192px"
                  className="object-cover"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                Ưu điểm phiên bản (cách nhau dấu phẩy) *
              </label>
              <textarea
                rows={2}
                required
                value={prosRaw}
                onChange={(e) => setProsRaw(e.target.value)}
                placeholder="Trang bị đầy đủ nhất, Tiết kiệm xăng vượt trội"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-emerald-500/20 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-rose-400 mb-1.5">
                Nhược điểm phiên bản (cách nhau dấu phẩy) *
              </label>
              <textarea
                rows={2}
                required
                value={consRaw}
                onChange={(e) => setConsRaw(e.target.value)}
                placeholder="Giá cao hơn bản tiêu chuẩn"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-rose-500/20 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-rose-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Review &amp; Trải nghiệm lái phiên bản này *
            </label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Đánh giá chi tiết cảm giác lái, trang bị đáng tiền hay chưa của phiên bản này..."
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
            />
          </div>

          {submitError && (
            <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {submitError}
            </div>
          )}
          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-matte-800 hover:bg-matte-700 disabled:opacity-50 text-gray-300 text-sm font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 disabled:opacity-50 text-white text-sm font-extrabold shadow-glow-orange"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu Phiên Bản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CompareModal({
  reviews,
  preselectCarId,
  onClose,
}: {
  reviews: CarReview[];
  preselectCarId: string | null;
  onClose: () => void;
}) {
  const targetCar =
    reviews.find((r) => r.id === preselectCarId) || reviews[0] || null;
  const allOptions = getAllVariantOptions(reviews);
  const carVariants = targetCar
    ? allOptions.filter((o) => o.car.id === targetCar.id)
    : [];

  const initialYears = (targetCar?.priceHistory || [])
    .map((h) => h.year)
    .sort((a, b) => a - b);

  const [mode, setMode] = useState<'years' | 'variants'>('years');
  const [yearCarId, setYearCarId] = useState<string>(targetCar?.id || '');
  const [yearA, setYearA] = useState<number>(
    initialYears[0] || targetCar?.year || 2024
  );
  const [yearB, setYearB] = useState<number>(
    initialYears[initialYears.length - 1] || targetCar?.year || 2025
  );
  const [varA, setVarA] = useState<string>(
    carVariants[0]?.key || allOptions[0]?.key || ''
  );
  const [varB, setVarB] = useState<string>(
    carVariants[1]?.key || allOptions[1]?.key || carVariants[0]?.key || ''
  );
  const dialogProps = useDialogA11y();

  if (!reviews.length) return null;

  const selectedCar =
    reviews.find((r) => r.id === yearCarId) || reviews[0];
  const history = [...(selectedCar.priceHistory || [])].sort(
    (a, b) => a.year - b.year
  );
  const itemA = history.find((h) => h.year === yearA) || history[0];
  const itemB =
    history.find((h) => h.year === yearB) || history[history.length - 1];

  const optA = allOptions.find((o) => o.key === varA) || allOptions[0];
  const optB =
    allOptions.find((o) => o.key === varB) || allOptions[1] || allOptions[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sport-orange/20 text-sport-orange flex items-center justify-center">
              <i className="fa-solid fa-code-compare" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                So Sánh Xe: Các Năm &amp; Phiên Bản
              </h2>
              <p className="text-xs text-gray-400">
                Đối chiếu thông số kỹ thuật, giá bán và điểm khác biệt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="self-end sm:self-auto text-gray-400 hover:text-white"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-matte-850 border border-white/10 w-fit mb-5">
          <button
            type="button"
            onClick={() => setMode('years')}
            className={
              mode === 'years'
                ? 'px-4 py-2 rounded-lg text-xs font-bold transition-all bg-sport-orange text-white shadow-glow-orange'
                : 'px-4 py-2 rounded-lg text-xs font-bold transition-all text-gray-400 hover:text-white'
            }
          >
            <i className="fa-regular fa-calendar-days mr-1.5" />
            So sánh theo Năm
          </button>
          <button
            type="button"
            onClick={() => setMode('variants')}
            className={
              mode === 'variants'
                ? 'px-4 py-2 rounded-lg text-xs font-bold transition-all bg-sport-cyan text-matte-950 shadow-glow-cyan'
                : 'px-4 py-2 rounded-lg text-xs font-bold transition-all text-gray-400 hover:text-white'
            }
          >
            <i className="fa-solid fa-layer-group mr-1.5" />
            So sánh Phiên bản / Mẫu xe
          </button>
        </div>

        {/* Controls */}
        {mode === 'years' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Chọn mẫu xe
              </label>
              <select
                value={selectedCar.id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setYearCarId(nextId);
                  const car = reviews.find((r) => r.id === nextId);
                  const yrs = (car?.priceHistory || [])
                    .map((h) => h.year)
                    .sort((a, b) => a - b);
                  setYearA(yrs[0] || car?.year || 2024);
                  setYearB(yrs[yrs.length - 1] || car?.year || 2025);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white focus:outline-none focus:border-sport-orange"
              >
                {reviews.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sport-cyanBright mb-1.5">
                Năm A
              </label>
              <select
                value={itemA?.year || yearA}
                onChange={(e) => setYearA(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-sport-cyan/30 text-sm text-white focus:outline-none"
              >
                {history.map((h) => (
                  <option key={h.year} value={h.year}>
                    Đời {h.year} ({h.priceMillion} triệu)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sport-orange mb-1.5">
                Năm B
              </label>
              <select
                value={itemB?.year || yearB}
                onChange={(e) => setYearB(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-sport-orange/30 text-sm text-white focus:outline-none"
              >
                {history.map((h) => (
                  <option key={h.year} value={h.year}>
                    Đời {h.year} ({h.priceMillion} triệu)
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sport-cyanBright mb-1.5">
                Phiên bản / Xe A
              </label>
              <select
                value={optA?.key || ''}
                onChange={(e) => setVarA(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-sport-cyan/30 text-sm text-white focus:outline-none"
              >
                {allOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sport-orange mb-1.5">
                Phiên bản / Xe B
              </label>
              <select
                value={optB?.key || ''}
                onChange={(e) => setVarB(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-matte-850 border border-sport-orange/30 text-sm text-white focus:outline-none"
              >
                {allOptions.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Result Table */}
        <div className="rounded-2xl bg-matte-850 border border-white/10 overflow-hidden">
          {mode === 'years' ? (
            !itemA || !itemB ? (
              <p className="p-6 text-sm text-gray-400 text-center">
                Mẫu xe này chưa đủ dữ liệu nhiều năm để so sánh.
              </p>
            ) : (
              (() => {
                const priceDiff =
                  Number(itemB.priceMillion) - Number(itemA.priceMillion);
                const diffText =
                  priceDiff === 0
                    ? 'Không đổi'
                    : priceDiff > 0
                    ? `+${priceDiff} triệu VNĐ`
                    : `${priceDiff} triệu VNĐ`;
                const rows: Array<[string, string, string, boolean]> = [
                  [
                    'Giá niêm yết',
                    `${itemA.priceMillion} triệu VNĐ`,
                    `${itemB.priceMillion} triệu VNĐ`,
                    itemA.priceMillion !== itemB.priceMillion,
                  ],
                  ['Chênh lệch giá', '—', diffText, priceDiff !== 0],
                  [
                    'Công suất (HP)',
                    itemA.hp || selectedCar.hp,
                    itemB.hp || selectedCar.hp,
                    (itemA.hp || selectedCar.hp) !== (itemB.hp || selectedCar.hp),
                  ],
                  [
                    'Mức tiêu thụ',
                    itemA.fuel || selectedCar.fuel,
                    itemB.fuel || selectedCar.fuel,
                    (itemA.fuel || selectedCar.fuel) !==
                      (itemB.fuel || selectedCar.fuel),
                  ],
                  [
                    'Kích thước (D x R x C)',
                    itemA.dimensions || selectedCar.chassis?.dimensions || '-',
                    itemB.dimensions || selectedCar.chassis?.dimensions || '-',
                    itemA.dimensions !== itemB.dimensions,
                  ],
                  [
                    'Nâng cấp / Đặc điểm',
                    itemA.features || itemA.note || '-',
                    itemB.features || itemB.note || '-',
                    true,
                  ],
                  [
                    'Ghi chú thị trường',
                    itemA.note || '-',
                    itemB.note || '-',
                    itemA.note !== itemB.note,
                  ],
                ];
                const carImg = selectedCar.image || FALLBACK_IMAGE;

                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-matte-900/60 border-b border-white/10">
                      <div className="rounded-xl overflow-hidden border border-sport-cyan/30 bg-matte-900">
                        <div className="relative h-40 overflow-hidden">
                          <Image
                            src={carImg}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_IMAGE;
                            }}
                            alt={selectedCar.name}
                            fill
                            sizes="(max-width: 640px) 100vw, 400px"
                            className="object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-transparent to-transparent" />
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-sport-cyan text-matte-950 text-[11px] font-extrabold">
                            Đời {itemA.year}
                          </span>
                        </div>
                        <div className="p-3 flex items-center justify-between">
                          <p className="text-xs font-extrabold text-white truncate">
                            {selectedCar.name}
                          </p>
                          <span className="text-xs font-mono font-bold text-sport-cyanBright">
                            {itemA.priceMillion} tr
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl overflow-hidden border border-sport-orange/30 bg-matte-900">
                        <div className="relative h-40 overflow-hidden">
                          <Image
                            src={carImg}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_IMAGE;
                            }}
                            alt={selectedCar.name}
                            fill
                            sizes="(max-width: 640px) 100vw, 400px"
                            className="object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-transparent to-transparent" />
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-sport-orange text-white text-[11px] font-extrabold">
                            Đời {itemB.year}
                          </span>
                        </div>
                        <div className="p-3 flex items-center justify-between">
                          <p className="text-xs font-extrabold text-white truncate">
                            {selectedCar.name}
                          </p>
                          <span className="text-xs font-mono font-bold text-sport-orange">
                            {itemB.priceMillion} tr
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm border-collapse">
                        <thead>
                          <tr className="bg-matte-900 border-b border-white/10">
                            <th className="p-3.5 text-gray-400 uppercase text-xs w-1/4">
                              Tiêu chí
                            </th>
                            <th className="p-3.5 text-sport-cyanBright font-extrabold w-[37.5%]">
                              {selectedCar.name} ({itemA.year})
                            </th>
                            <th className="p-3.5 text-sport-orange font-extrabold w-[37.5%]">
                              {selectedCar.name} ({itemB.year})
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {rows.map(([label, valA, valB, isDiff]) => (
                            <tr
                              key={label}
                              className={isDiff ? 'bg-white/[0.02]' : ''}
                            >
                              <td className="p-3.5 text-gray-400 font-semibold">
                                {label}
                                {isDiff && (
                                  <span
                                    className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-sport-orange"
                                    title="Có sự khác biệt"
                                  />
                                )}
                              </td>
                              <td className="p-3.5 text-gray-200 font-medium">
                                {valA}
                              </td>
                              <td className="p-3.5 text-white font-semibold">
                                {valB}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()
            )
          ) : optA && optB ? (
            (() => {
              const chA = optA.car.chassis || {};
              const chB = optB.car.chassis || {};
              const rows: Array<[string, string, string, boolean]> = [
                [
                  'Phân khúc',
                  optA.car.segment,
                  optB.car.segment,
                  optA.car.segment !== optB.car.segment,
                ],
                [
                  'Giá tham khảo',
                  optA.variant.price,
                  optB.variant.price,
                  optA.variant.price !== optB.variant.price,
                ],
                [
                  'Động cơ',
                  optA.variant.engine || optA.car.engine,
                  optB.variant.engine || optB.car.engine,
                  (optA.variant.engine || optA.car.engine) !==
                    (optB.variant.engine || optB.car.engine),
                ],
                [
                  'Công suất',
                  optA.variant.hp || optA.car.hp,
                  optB.variant.hp || optB.car.hp,
                  (optA.variant.hp || optA.car.hp) !==
                    (optB.variant.hp || optB.car.hp),
                ],
                [
                  'Hệ dẫn động',
                  optA.variant.drivetrain || optA.car.drivetrain,
                  optB.variant.drivetrain || optB.car.drivetrain,
                  (optA.variant.drivetrain || optA.car.drivetrain) !==
                    (optB.variant.drivetrain || optB.car.drivetrain),
                ],
                [
                  'Tiêu thụ nhiên liệu',
                  optA.variant.fuel || optA.car.fuel,
                  optB.variant.fuel || optB.car.fuel,
                  (optA.variant.fuel || optA.car.fuel) !==
                    (optB.variant.fuel || optB.car.fuel),
                ],
                [
                  'Dài x Rộng x Cao',
                  chA.dimensions || '-',
                  chB.dimensions || '-',
                  chA.dimensions !== chB.dimensions,
                ],
                [
                  'Chiều dài cơ sở',
                  chA.wheelbase || '-',
                  chB.wheelbase || '-',
                  chA.wheelbase !== chB.wheelbase,
                ],
                [
                  'Khoảng sáng gầm',
                  chA.clearance || '-',
                  chB.clearance || '-',
                  chA.clearance !== chB.clearance,
                ],
                [
                  'Điểm nhấn phiên bản',
                  optA.variant.highlight || '-',
                  optB.variant.highlight || '-',
                  true,
                ],
              ];
              const imgA = optA.variant.image || optA.car.image || FALLBACK_IMAGE;
              const imgB = optB.variant.image || optB.car.image || FALLBACK_IMAGE;

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-matte-900/60 border-b border-white/10">
                    <div className="rounded-xl overflow-hidden border border-sport-cyan/40 bg-matte-900">
                      <div className="relative h-44 overflow-hidden">
                        <Image
                          src={imgA}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_IMAGE;
                          }}
                          alt={optA.label}
                          fill
                          sizes="(max-width: 640px) 100vw, 400px"
                          className="object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-transparent to-transparent" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-sport-cyan text-matte-950 text-[11px] font-extrabold">
                          {optA.car.segment}
                        </span>
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-mono font-bold">
                          {optA.variant.engine || optA.car.engine}
                        </span>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-sport-cyanBright truncate">
                          {optA.label}
                        </p>
                        <span className="text-xs font-mono font-bold text-white shrink-0">
                          {optA.variant.price}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-sport-orange/40 bg-matte-900">
                      <div className="relative h-44 overflow-hidden">
                        <Image
                          src={imgB}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_IMAGE;
                          }}
                          alt={optB.label}
                          fill
                          sizes="(max-width: 640px) 100vw, 400px"
                          className="object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-transparent to-transparent" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-sport-orange text-white text-[11px] font-extrabold">
                          {optB.car.segment}
                        </span>
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-mono font-bold">
                          {optB.variant.engine || optB.car.engine}
                        </span>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-extrabold text-sport-orange truncate">
                          {optB.label}
                        </p>
                        <span className="text-xs font-mono font-bold text-white shrink-0">
                          {optB.variant.price}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-matte-900 border-b border-white/10">
                          <th className="p-3.5 text-gray-400 uppercase text-xs w-1/4">
                            Thông số
                          </th>
                          <th className="p-3.5 text-sport-cyanBright font-extrabold w-[37.5%]">
                            {optA.label}
                          </th>
                          <th className="p-3.5 text-sport-orange font-extrabold w-[37.5%]">
                            {optB.label}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {rows.map(([label, valA, valB, isDiff]) => (
                          <tr
                            key={label}
                            className={isDiff ? 'bg-white/[0.02]' : ''}
                          >
                            <td className="p-3.5 text-gray-400 font-semibold">
                              {label}
                              {isDiff && (
                                <span
                                  className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-sport-cyanBright"
                                  title="Khác biệt"
                                />
                              )}
                            </td>
                            <td className="p-3.5 text-gray-200 font-medium">
                              {valA}
                            </td>
                            <td className="p-3.5 text-white font-semibold">
                              {valB}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()
          ) : null}
        </div>
      </div>
    </div>
  );
}
