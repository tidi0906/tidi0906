'use client';

import { useState } from 'react';
import type { SpotPoolItem, Trip } from '@/lib/types';
import { geocodeNominatim, type GeocodeResult } from '@/lib/geo-client';
import {
  getDayOptions,
  getPlaceTagMeta,
  hasValidCoords,
  PLACE_TAGS,
} from '@/lib/travel-helpers';
import { useDialogA11y } from '@/lib/use-dialog-a11y';
import { sanitizeHttpUrl } from '@/lib/url-safety';
import SpotsMiniMap from './SpotsMiniMap';

interface TravelSpotsModalProps {
  trip: Trip;
  mapIsDark: boolean;
  onToggleMapTheme: () => void;
  onClose: () => void;
  onUpdateTrip: (updated: Trip) => void;
  onAddPoolSpotToItinerary: (spot: SpotPoolItem, day: string) => void;
}

export default function TravelSpotsModal({
  trip,
  mapIsDark,
  onToggleMapTheme,
  onClose,
  onUpdateTrip,
  onAddPoolSpotToItinerary,
}: TravelSpotsModalProps) {
  const [filter, setFilter] = useState<'all' | 'play' | 'food'>('all');
  const [pickMode, setPickMode] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [focusSpotId, setFocusSpotId] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<GeocodeResult[] | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    item: GeocodeResult;
    idx: number;
  } | null>(null);

  // Add spot form state
  const [spotName, setSpotName] = useState('');
  const [spotTag, setSpotTag] = useState('Vui chơi');
  const [spotCost, setSpotCost] = useState('200000');
  const [spotRating, setSpotRating] = useState('4.8');
  const [spotCoords, setSpotCoords] = useState('');
  const [spotNote, setSpotNote] = useState('');

  // Per-spot day picker
  const [daySelections, setDaySelections] = useState<Record<string, string>>({});
  const dialogProps = useDialogA11y();
  const dayOptions = getDayOptions(trip);

  const spotPool = trip.spotPool || [];
  const playList = spotPool.filter((p) => (p.tag || 'Vui chơi') !== 'Ăn uống');
  const foodList = spotPool.filter((p) => (p.tag || 'Vui chơi') === 'Ăn uống');

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      const res = await geocodeNominatim(q);
      setSearchResults(res);
    } catch {
      setSearchError('Lỗi kết nối API tìm kiếm. Vui lòng thử lại.');
    } finally {
      setIsSearching(false);
    }
  }

  function clearSearch() {
    setSearchQuery('');
    setSearchResults(null);
    setSearchError(null);
    setPreviewItem(null);
  }

  function selectFromSearch(idx: number) {
    if (!searchResults) return;
    const item = searchResults[idx];
    if (!item) return;
    const lat = Number(parseFloat(String(item.lat)).toFixed(6));
    const lon = Number(parseFloat(String(item.lon)).toFixed(6));
    const shortName = item.name || item.display_name.split(',')[0];
    setPreviewItem({ item, idx });
    setShowAddForm(true);
    setSpotName(shortName);
    setSpotCoords(!isNaN(lat) && !isNaN(lon) ? `${lat}, ${lon}` : '');
    if (!spotNote.trim()) {
      setSpotNote(item.display_name);
    }
  }

  function handleAddSpot(e: React.FormEvent) {
    e.preventDefault();
    if (!spotName.trim()) return;
    let lat: number | null = null;
    let lon: number | null = null;
    if (spotCoords.trim()) {
      const parts = spotCoords
        .trim()
        .split(/[,\s]+/)
        .filter(Boolean)
        .map(Number)
        .filter((n) => Number.isFinite(n));
      if (
        parts.length >= 2 &&
        parts[0] >= -90 &&
        parts[0] <= 90 &&
        parts[1] >= -180 &&
        parts[1] <= 180
      ) {
        lat = parts[0];
        lon = parts[1];
      }
    }

    const newSpot: SpotPoolItem = {
      id: `sp-${Date.now()}`,
      name: spotName.trim(),
      tag: spotTag,
      cost: Math.max(0, Number(spotCost) || 0),
      rating: Math.min(5, Math.max(1, parseFloat(spotRating) || 4.8)),
      lat,
      lon,
      gmapsUrl:
        lat !== null && lon !== null
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${spotName.trim()} ${lat},${lon}`
            )}`
          : '',
      note: spotNote.trim(),
    };

    onUpdateTrip({ ...trip, spotPool: [...spotPool, newSpot] });
    setSpotName('');
    setSpotCoords('');
    setSpotNote('');
    setPreviewItem(null);
    setShowAddForm(false);
  }

  function handleDeleteSpot(spotId: string) {
    onUpdateTrip({
      ...trip,
      spotPool: spotPool.filter((s) => s.id !== spotId),
    });
  }

  function renderSectionBlock(
    title: string,
    iconCls: string,
    colorCls: string,
    items: SpotPoolItem[]
  ) {
    if (!items.length) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span
            className={`text-xs font-extrabold uppercase tracking-wider ${colorCls} flex items-center gap-1.5`}
          >
            <i className={`fa-solid ${iconCls}`} />
            <span>
              {title} ({items.length})
            </span>
          </span>
          <span className="text-[11px] font-mono font-bold text-gray-400">
            {items
              .reduce((s, p) => s + (Number(p.cost) || 0), 0)
              .toLocaleString('vi-VN')}{' '}
            VNĐ
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((p) => {
            const tagMeta = getPlaceTagMeta(p.tag || 'Vui chơi');
            const mapHref =
              sanitizeHttpUrl(p.gmapsUrl) ||
              (hasValidCoords(p)
                ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${p.name} ${p.lat},${p.lon}`
                  )}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    p.name
                  )}`);
            const selectedDay = daySelections[p.id] || 'Ngày 1';

            return (
              <div
                key={p.id}
                role={hasValidCoords(p) ? 'button' : undefined}
                tabIndex={hasValidCoords(p) ? 0 : undefined}
                onClick={() => {
                  if (hasValidCoords(p)) setFocusSpotId(p.id);
                }}
                onKeyDown={(e) => {
                  if (
                    hasValidCoords(p) &&
                    (e.key === 'Enter' || e.key === ' ')
                  ) {
                    e.preventDefault();
                    setFocusSpotId(p.id);
                  }
                }}
                className={`p-3 rounded-xl bg-matte-850 border border-white/10 hover:border-sport-cyan/40 transition-all space-y-2 ${
                  hasValidCoords(p) ? 'cursor-pointer' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-white leading-snug">
                    {p.name}
                  </h4>
                  <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0">
                    ★ {Number(p.rating || 4.5).toFixed(1)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span
                    className={`px-1.5 py-0.5 rounded border font-bold ${tagMeta.cls}`}
                  >
                    {p.tag || 'Vui chơi'}
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {Number(p.cost || 0).toLocaleString('vi-VN')} VNĐ
                  </span>
                  {hasValidCoords(p) && (
                    <span className="font-mono text-gray-400">
                      ({Number(p.lat).toFixed(3)}, {Number(p.lon).toFixed(3)})
                    </span>
                  )}
                </div>
                {p.note && (
                  <p className="text-[11px] text-gray-400 line-clamp-2">{p.note}</p>
                )}
                <div
                  className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-white/5 text-[11px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <select
                      value={selectedDay}
                      onChange={(e) =>
                        setDaySelections((prev) => ({
                          ...prev,
                          [p.id]: e.target.value,
                        }))
                      }
                      className="px-1.5 py-1 rounded bg-matte-900 border border-white/10 text-[10px] font-bold text-white"
                    >
                      {dayOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onAddPoolSpotToItinerary(p, selectedDay)}
                      className="px-2 py-1 rounded bg-sport-orange/20 hover:bg-sport-orange text-sport-orange hover:text-white text-[10px] font-extrabold transition-colors"
                    >
                      + Vào lịch
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={mapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sport-cyanBright hover:underline font-semibold"
                    >
                      <i className="fa-solid fa-location-arrow mr-0.5" />
                      Map
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteSpot(p.id)}
                      title="Xóa khỏi kho"
                      className="text-gray-500 hover:text-red-400"
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-4xl max-h-[94vh] sm:max-h-[90vh] overflow-y-auto rounded-2xl bg-matte-900 border border-white/15 shadow-2xl p-4 sm:p-6 space-y-4 sm:space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <i className="fa-solid fa-utensils" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Địa Điểm Đi Chơi &amp; Ăn Uống
              </h2>
              <p className="text-xs text-gray-400">
                {playList.length} điểm đi chơi • {foodList.length} điểm ăn uống
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-matte-850 p-1 border border-white/10">
              {(
                [
                  ['all', 'Tất cả'],
                  ['play', 'Đi chơi'],
                  ['food', 'Ăn uống'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={
                    filter === key
                      ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-sport-orange text-white'
                      : 'px-3 py-1.5 rounded-lg text-xs font-bold text-gray-400 hover:text-white'
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-white ml-1"
            >
              <i className="fa-solid fa-xmark text-lg" />
            </button>
          </div>
        </div>

        {/* Search Address / Place */}
        <div className="rounded-2xl border border-white/10 bg-matte-850/80 p-3.5 space-y-2.5">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <i className="fa-solid fa-magnifying-glass-location absolute left-3.5 top-1/2 -translate-y-1/2 text-sport-cyanBright text-xs" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm địa chỉ đi chơi / ăn uống (VD: Hồ Gươm, Phở Thìn, Tràng An...)"
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-matte-900 border border-white/15 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
              />
              {(searchQuery || searchResults) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  title="Xóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-4 py-2 rounded-xl bg-sport-cyan hover:bg-sport-cyanBright text-matte-950 text-xs font-extrabold transition-all shrink-0"
            >
              {isSearching ? '...' : 'Tìm địa chỉ'}
            </button>
          </form>

          {(isSearching || searchError || searchResults) && (
            <div className="space-y-1.5 max-h-44 overflow-y-auto rounded-xl bg-matte-950/90 border border-white/10 p-2">
              {isSearching && (
                <p className="text-xs text-gray-400 p-2">
                  <i className="fa-solid fa-spinner fa-spin mr-1.5" />
                  Đang tìm kiếm địa chỉ...
                </p>
              )}
              {searchError && (
                <p className="text-xs text-rose-400 p-2">{searchError}</p>
              )}
              {!isSearching &&
                !searchError &&
                searchResults &&
                searchResults.length === 0 && (
                  <p className="text-xs text-gray-400 p-2">
                    Không tìm thấy địa chỉ phù hợp. Hãy thử từ khóa chi tiết hơn!
                  </p>
                )}
              {!isSearching &&
                searchResults &&
                searchResults.map((item, idx) => {
                  const shortName = item.name || item.display_name.split(',')[0];
                  const isPreview = previewItem?.idx === idx;
                  return (
                    <div
                      key={`${item.lat}-${item.lon}-${idx}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setPreviewItem({ item, idx })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPreviewItem({ item, idx });
                        }
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        isPreview
                          ? 'border-sport-orange bg-sport-orange/10'
                          : 'bg-matte-900 hover:bg-sport-cyan/15 border-white/5 hover:border-sport-cyan/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <i className="fa-solid fa-location-dot text-sport-orange text-[11px] shrink-0" />
                          <span className="truncate">{shortName}</span>
                        </p>
                        <p className="text-[11px] text-gray-400 truncate pl-4">
                          {item.display_name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectFromSearch(idx);
                        }}
                        className="px-2.5 py-1 rounded-md bg-sport-cyan/20 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 text-[10px] font-extrabold shrink-0 transition-colors"
                      >
                        Chọn
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Mini Map */}
        <div className="rounded-2xl border border-white/10 bg-matte-950 overflow-hidden">
          <div className="px-4 py-2.5 bg-matte-850/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 text-gray-200 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                Chỗ ở
              </span>
              <span className="flex items-center gap-1.5 text-gray-200 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                Đi chơi
              </span>
              <span className="flex items-center gap-1.5 text-gray-200 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                Ăn uống
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-matte-950 text-[11px] font-extrabold border border-emerald-500/40 transition-colors"
              >
                <i className="fa-solid fa-plus mr-1" />
                Thêm
              </button>
              <button
                type="button"
                onClick={() => setPickMode((prev) => !prev)}
                className={
                  pickMode
                    ? 'px-2.5 py-1 rounded-lg bg-sport-orange text-white text-[11px] font-extrabold border border-sport-orange shadow-glow-orange transition-colors'
                    : 'px-2.5 py-1 rounded-lg bg-sport-orange/20 hover:bg-sport-orange text-sport-orange hover:text-white text-[11px] font-bold border border-sport-orange/40 transition-colors'
                }
              >
                <i className="fa-solid fa-crosshairs mr-1" />
                Chọn từ tọa độ
              </button>
              <button
                type="button"
                onClick={() => setFitTrigger((c) => c + 1)}
                className="px-2.5 py-1 rounded-lg bg-matte-800 hover:bg-matte-700 text-[11px] font-bold text-gray-200 border border-white/10 transition-colors"
              >
                <i className="fa-solid fa-expand mr-1" />
                Xem tất cả ghim
              </button>
              <button
                type="button"
                onClick={onToggleMapTheme}
                className="px-2.5 py-1 rounded-lg bg-matte-800 hover:bg-matte-700 text-[11px] font-bold text-sport-cyanBright border border-sport-cyan/30 transition-colors"
              >
                <i className="fa-solid fa-map mr-1" />
                {mapIsDark ? 'Nền sáng' : 'Nền tối'}
              </button>
            </div>
          </div>

          {pickMode && (
            <div className="px-4 py-2 bg-sport-orange/15 border-b border-sport-orange/30 text-xs text-orange-200 flex items-center justify-between gap-2">
              <span>
                <i className="fa-solid fa-location-crosshairs mr-1.5 text-sport-orange" />
                Click lên bản đồ để lấy tọa độ &amp; tên địa điểm tự động!
              </span>
              <button
                type="button"
                onClick={() => setPickMode(false)}
                className="text-[11px] font-bold text-sport-orange hover:underline shrink-0"
              >
                Hủy
              </button>
            </div>
          )}

          <SpotsMiniMap
            trip={trip}
            filter={filter}
            mapIsDark={mapIsDark}
            pickMode={pickMode}
            fitTrigger={fitTrigger}
            focusSpotId={focusSpotId}
            previewSearchItem={previewItem}
            onSelectPreviewSearch={selectFromSearch}
            onPickCoordinate={(name, lat, lon) => {
              setShowAddForm(true);
              setSpotName(name);
              setSpotCoords(`${lat}, ${lon}`);
              setPickMode(false);
            }}
          />
        </div>

        {/* Inline Add Spot Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSpot}
            className="rounded-2xl bg-matte-850 border border-emerald-500/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                <i className="fa-solid fa-plus-circle mr-1.5" />
                Thêm Địa Điểm Đi Chơi / Ăn Uống
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-gray-400 hover:text-white text-xs"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={spotName}
                onChange={(e) => setSpotName(e.target.value)}
                placeholder="Tên địa điểm / quán ăn *"
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
              />
              <select
                value={spotTag}
                onChange={(e) => setSpotTag(e.target.value)}
                className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
              >
                {PLACE_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                step={10000}
                value={spotCost}
                onChange={(e) => setSpotCost(e.target.value)}
                placeholder="Chi phí dự kiến (VNĐ)"
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-emerald-400 focus:outline-none"
              />
              <input
                type="number"
                min={1}
                max={5}
                step={0.1}
                value={spotRating}
                onChange={(e) => setSpotRating(e.target.value)}
                placeholder="Sao (1-5)"
                className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-amber-400 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={spotCoords}
                onChange={(e) => setSpotCoords(e.target.value)}
                placeholder="Tọa độ: lat, lon (tự điền khi chọn trên map, không bắt buộc)"
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono text-sport-cyanBright placeholder-gray-500 focus:outline-none"
              />
              <input
                type="text"
                value={spotNote}
                onChange={(e) => setSpotNote(e.target.value)}
                placeholder="Ghi chú (món ngon, vé vào cửa, kinh nghiệm...)"
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none"
              />
              <button
                type="submit"
                className="sm:col-span-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-matte-950 text-xs font-extrabold transition-colors"
              >
                + Lưu điểm
              </button>
            </div>
          </form>
        )}

        {/* Spots List */}
        <div className="space-y-4">
          {spotPool.length === 0 ? (
            <p className="text-xs text-gray-500 italic py-4 text-center">
              Chưa có địa điểm nào trong kho. Bấm <strong>&quot;+ Thêm&quot;</strong>{' '}
              hoặc <strong>&quot;Chọn từ tọa độ&quot;</strong> ở trên để lưu địa điểm
              chung!
            </p>
          ) : (
            <>
              {(filter === 'all' || filter === 'play') &&
                renderSectionBlock(
                  'Địa Điểm Đi Chơi',
                  'fa-gamepad',
                  'text-sport-cyanBright',
                  playList
                )}
              {(filter === 'all' || filter === 'food') &&
                renderSectionBlock(
                  'Địa Điểm Ăn Uống',
                  'fa-utensils',
                  'text-amber-300',
                  foodList
                )}
              {((filter === 'play' && playList.length === 0) ||
                (filter === 'food' && foodList.length === 0)) && (
                <p className="text-xs text-gray-500 italic py-4 text-center">
                  Không có mục nào trong nhóm đang lọc.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-white/10">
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
  );
}
