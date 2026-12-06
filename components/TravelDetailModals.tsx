'use client';

import Image from 'next/image';
import { useState } from 'react';
import { FALLBACK_IMAGE } from '@/lib/default-data';
import { readAndCompressImageFile } from '@/lib/image-upload';
import { calculatePlannedTotals, getTripDayPlans } from '@/lib/travel-helpers';
import { useDialogA11y } from '@/lib/use-dialog-a11y';
import type { DayPlan, Trip } from '@/lib/types';

export function TripDetailModal({
  trip,
  onClose,
  onUpdateTrip,
  onDeleteTrip,
}: {
  trip: Trip;
  onClose: () => void;
  onUpdateTrip: (updated: Trip) => void;
  onDeleteTrip: (tripId: string) => void;
}) {
  const [isEditingItinerary, setIsEditingItinerary] = useState(false);
  const [draftDays, setDraftDays] = useState<DayPlan[]>([]);
  const [newChecklistText, setNewChecklistText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const dialogProps = useDialogA11y();

  const { grandTotal: totalCost } = calculatePlannedTotals(trip);

  const checklist = trip.checklist || [];
  const doneCount = checklist.filter((i) => i.done).length;
  const dayPlans = getTripDayPlans(trip);

  function startEditItinerary() {
    setDraftDays(structuredClone(dayPlans));
    setIsEditingItinerary(true);
  }

  function saveItinerary() {
    const cleaned = draftDays
      .map((d) => ({
        day: d.day.trim() || 'Ngày',
        content: d.content.trim(),
      }))
      .filter((d) => d.content || d.day);
    onUpdateTrip({
      ...trip,
      dayPlans: cleaned,
      itinerary: cleaned.map((d) => `${d.day}: ${d.content}`),
    });
    setIsEditingItinerary(false);
  }

  function toggleChecklist(idx: number) {
    const next = checklist.map((item, i) =>
      i === idx ? { ...item, done: !item.done } : item
    );
    onUpdateTrip({ ...trip, checklist: next });
  }

  function removeChecklist(idx: number) {
    const next = checklist.filter((_, i) => i !== idx);
    onUpdateTrip({ ...trip, checklist: next });
  }

  function addChecklist(e: React.FormEvent) {
    e.preventDefault();
    const text = newChecklistText.trim();
    if (!text) return;
    onUpdateTrip({
      ...trip,
      checklist: [...checklist, { text, done: false }],
    });
    setNewChecklistText('');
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
        className="modal-enter relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl"
      >
        {/* Cover Image Header */}
        <div className="relative h-56 sm:h-64 w-full overflow-hidden">
          <Image
            src={trip.image || FALLBACK_IMAGE}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = FALLBACK_IMAGE;
            }}
            alt={trip.title}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-matte-900/50 to-transparent" />
          <label
            title="Tải ảnh minh họa mới cho chuyến đi"
            className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-sport-cyan hover:text-matte-950 text-white text-xs font-bold cursor-pointer transition-colors backdrop-blur-md border border-white/15"
          >
            <i className="fa-solid fa-camera" />
            <span>Đổi ảnh bìa</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadError(null);
                try {
                  const dataUrl = await readAndCompressImageFile(file);
                  onUpdateTrip({ ...trip, image: dataUrl });
                } catch (err) {
                  setUploadError(
                    err instanceof Error
                      ? err.message
                      : 'Không thể đọc file ảnh.'
                  );
                }
              }}
            />
          </label>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 hover:bg-sport-orange text-white flex items-center justify-center transition-colors backdrop-blur-md border border-white/15"
            aria-label="Đóng"
          >
            <i className="fa-solid fa-xmark" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-1 rounded-lg bg-sport-orange text-white text-xs font-bold">
                {trip.date}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-matte-850/90 border border-sport-cyan/40 text-sport-cyanBright text-xs font-mono font-bold">
                Tổng dự kiến: {totalCost.toLocaleString('vi-VN')} VNĐ
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-snug">
              {trip.title}
            </h2>
          </div>
        </div>

        {uploadError && (
          <div className="mx-6 mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {uploadError}
          </div>
        )}

        {/* Body */}
        <div className="p-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-sport-orange flex items-center gap-2">
                <i className="fa-solid fa-map-location-dot" />
                <span>Lịch Trình Đi Chơi Chi Tiết Từng Ngày</span>
              </h3>
              <div className="flex items-center gap-2">
                {!isEditingItinerary ? (
                  <button
                    type="button"
                    onClick={startEditItinerary}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/40 text-xs font-bold transition-all"
                  >
                    <i className="fa-solid fa-pen-to-square" />
                    <span>Chỉnh sửa lịch trình</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={saveItinerary}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-matte-950 text-xs font-extrabold transition-all"
                    >
                      <i className="fa-solid fa-floppy-disk" />
                      <span>Lưu lịch trình</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingItinerary(false)}
                      className="px-3 py-1.5 rounded-xl bg-matte-800 text-gray-300 text-xs font-semibold"
                    >
                      Hủy
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {isEditingItinerary
                ? draftDays.map((item, idx) => (
                    <div
                      key={`${item.day}-${idx}`}
                      className="p-4 rounded-xl bg-matte-850 border border-sport-cyan/40 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={item.day}
                          onChange={(e) =>
                            setDraftDays((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, day: e.target.value } : d
                              )
                            )
                          }
                          className="w-36 px-2.5 py-1 rounded-lg bg-matte-900 border border-white/15 text-xs font-extrabold text-sport-orange focus:outline-none focus:border-sport-orange"
                        />
                        {draftDays.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftDays((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-xs text-rose-400 hover:text-rose-300 font-semibold"
                          >
                            <i className="fa-solid fa-trash-can mr-1" />
                            Xóa ngày
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={item.content}
                        onChange={(e) =>
                          setDraftDays((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, content: e.target.value } : d
                            )
                          )
                        }
                        placeholder="Nhập lịch trình chi tiết cho ngày này..."
                        className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs sm:text-sm text-gray-200 focus:outline-none focus:border-sport-cyan leading-relaxed"
                      />
                    </div>
                  ))
                : dayPlans.map((item, index) => (
                    <div
                      key={index}
                      className="p-4 rounded-xl bg-matte-850 border border-white/10 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-sport-orange/20 border border-sport-orange/30 text-sport-orange font-mono text-xs font-extrabold">
                          {item.day}
                        </span>
                        <span className="text-[11px] text-gray-500">
                          Kế hoạch ngày {index + 1}
                        </span>
                      </div>
                      <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-line">
                        {item.content}
                      </p>
                    </div>
                  ))}
            </div>

            {isEditingItinerary && (
              <button
                type="button"
                onClick={() =>
                  setDraftDays((prev) => [
                    ...prev,
                    { day: `Ngày ${prev.length + 1}`, content: '' },
                  ])
                }
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-matte-850 hover:bg-matte-800 text-sport-orange border border-sport-orange/30 text-xs font-bold"
              >
                <i className="fa-solid fa-plus" />
                <span>Thêm ngày mới</span>
              </button>
            )}
          </div>

          {/* Checklist */}
          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2">
                <i className="fa-solid fa-list-check" />
                <span>Checklist Đồ Dùng Cần Mang</span>
              </h3>
              <span className="text-xs font-mono text-gray-400">
                {doneCount}/{checklist.length} đã xong
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {checklist.length === 0 ? (
                <p className="text-xs text-gray-500 col-span-full">
                  Chưa có mục checklist nào. Hãy thêm bên dưới.
                </p>
              ) : (
                checklist.map((item, idx) => (
                  <label
                    key={`${idx}-${item.text.slice(0, 16)}`}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl bg-matte-850 border cursor-pointer hover:border-white/20 transition-colors ${
                      item.done
                        ? 'border-sport-cyan/40 bg-sport-cyan/5'
                        : 'border-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => toggleChecklist(idx)}
                        className="w-4 h-4 rounded accent-sport-cyan cursor-pointer shrink-0"
                      />
                      <span
                        className={`text-sm truncate ${
                          item.done ? 'line-through text-gray-500' : 'text-gray-200'
                        }`}
                      >
                        {item.text}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        removeChecklist(idx);
                      }}
                      className="text-gray-600 hover:text-red-400 text-xs px-1"
                      title="Xóa mục này"
                    >
                      <i className="fa-solid fa-xmark" />
                    </button>
                  </label>
                ))
              )}
            </div>

            <form onSubmit={addChecklist} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                placeholder="Thêm món đồ cần mang..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-matte-800 hover:bg-sport-cyan hover:text-matte-950 text-sport-cyanBright border border-sport-cyan/30 text-xs font-bold transition-colors"
              >
                + Thêm
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onDeleteTrip(trip.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 text-xs font-bold transition-all"
            >
              <i className="fa-solid fa-trash-can" />
              <span>Xóa chuyến đi này</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-matte-800 hover:bg-matte-700 text-white text-sm font-semibold border border-white/10 transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AddTripModal({
  onClose,
  onCreateTrip,
}: {
  onClose: () => void;
  onCreateTrip: (newTrip: Trip) => Promise<void> | void;
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [cost, setCost] = useState('');
  const [image, setImage] = useState('');
  const [itineraryRaw, setItineraryRaw] = useState('');
  const dialogProps = useDialogA11y();
  const [checklistRaw, setChecklistRaw] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFormError(null);
    const itinerary = itineraryRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const checklist = checklistRaw.trim()
      ? checklistRaw
          .split(',')
          .map((item) => ({ text: item.trim(), done: false }))
          .filter((i) => i.text)
      : [
          { text: 'Giấy tờ tùy thân (CCCD / Hộ chiếu)', done: false },
          { text: 'Sạc dự phòng & dây sạc', done: false },
          { text: 'Thuốc cá nhân cơ bản', done: false },
        ];

    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      title: title.trim(),
      date: date.trim(),
      cost: cost.trim(),
      image: image.trim() || FALLBACK_IMAGE,
      baseHotel: null,
      places: [],
      itinerary,
      checklist,
    };
    try {
      await onCreateTrip(newTrip);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể tạo chuyến đi.'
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
        className="modal-enter relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl p-6"
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sport-orange/20 text-sport-orange flex items-center justify-center">
              <i className="fa-solid fa-plane-departure" />
            </div>
            <h2 className="text-lg font-extrabold text-white">
              Thêm Kế Hoạch Chuyến Đi Mới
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
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Tên chuyến đi *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Khám phá Hà Giang mùa hoa Tam Giác Mạch (3N2Đ)"
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Ngày đi / Thời gian *
              </label>
              <input
                type="text"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="VD: 20/11/2026 - 23/11/2026"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                Chi phí dự kiến ban đầu *
              </label>
              <input
                type="text"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="VD: 6.500.000 VNĐ"
                className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Tự động cập nhật khi thêm địa điểm hoặc phòng ở.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Ảnh minh họa chuyến đi (URL hoặc chọn ảnh từ máy)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://images.unsplash.com/photo-... hoặc chọn ảnh"
                className="flex-1 px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
              />
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-matte-800 hover:bg-sport-orange text-sport-orange hover:text-white border border-sport-orange/40 text-xs font-bold cursor-pointer transition-colors shrink-0">
                <i className="fa-solid fa-image" />
                <span>Tải ảnh lên</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setFormError(null);
                    try {
                      const dataUrl = await readAndCompressImageFile(file);
                      setImage(dataUrl);
                    } catch (err) {
                      setFormError(
                        err instanceof Error
                          ? err.message
                          : 'Không thể đọc file ảnh.'
                      );
                    }
                  }}
                />
              </label>
            </div>
            {image && (
              <div className="relative mt-2.5 h-32 w-full overflow-hidden rounded-xl border border-white/15">
                <Image
                  src={image}
                  alt="Xem trước ảnh bìa"
                  fill
                  sizes="(max-width: 768px) 100vw, 576px"
                  className="object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Lịch trình chi tiết (mỗi dòng 1 ngày hoặc 1 mốc) *
            </label>
            <textarea
              rows={4}
              required
              value={itineraryRaw}
              onChange={(e) => setItineraryRaw(e.target.value)}
              placeholder="Ngày 1: Di chuyển, nhận phòng, khám phá trung tâm&#10;Ngày 2: Check-in các điểm nổi bật, thưởng thức đặc sản&#10;Ngày 3: Mua quà lưu niệm và lên đường về"
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              Checklist đồ cần mang (cách nhau bởi dấu phẩy)
            </label>
            <input
              type="text"
              value={checklistRaw}
              onChange={(e) => setChecklistRaw(e.target.value)}
              placeholder="CCCD/Hộ chiếu, Sạc dự phòng, Áo khoác gió, Thuốc cá nhân"
              className="w-full px-4 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
            />
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {formError}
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
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 disabled:opacity-50 text-white text-sm font-bold shadow-glow-orange"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu Kế Hoạch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
