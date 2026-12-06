'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { FALLBACK_IMAGE } from '@/lib/default-data';
import { readAndCompressImageFile } from '@/lib/image-upload';
import { sanitizeHttpUrl } from '@/lib/url-safety';
import {
  fetchOSRMRoute,
  geocodeNominatim,
  haversineKm,
  type GeocodeResult,
} from '@/lib/geo-client';
import {
  calcDurationLabel,
  calculatePlannedTotals,
  getDayOptions,
  getPlaceTagMeta,
  hasValidCoords,
  PLACE_TAGS,
} from '@/lib/travel-helpers';
import type { SpotPoolItem, Trip, TripPlace } from '@/lib/types';
import TravelBudgetModal from './TravelBudgetModal';
import { AddTripModal, TripDetailModal } from './TravelDetailModals';
import TravelMap, { type PickedPoint } from './TravelMap';
import TravelSpotsModal from './TravelSpotsModal';

interface TravelSectionProps {
  trips: Trip[];
  initialViewMode?: 'overview' | 'workspace';
  initialTripId?: string | null;
  onCreateTrip: (trip: Trip) => Promise<void>;
  onUpdateTrip: (trip: Trip) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<boolean | void>;
}

interface PendingPlace {
  name: string;
  displayName: string;
  lat: number | null;
  lon: number | null;
  distanceKm: number | null;
  durationMin: number | null;
  routeCoords: [number, number][] | null;
}

export default function TravelSection({
  trips,
  initialViewMode = 'overview',
  initialTripId = null,
  onCreateTrip,
  onUpdateTrip,
  onDeleteTrip,
}: TravelSectionProps) {
  const router = useRouter();
  const viewMode = initialViewMode;
  const [activeTripId, setActiveTripId] = useState<string | null>(
    initialTripId ?? trips[0]?.id ?? null
  );

  // Modals
  const [showAddTripModal, setShowAddTripModal] = useState(false);
  const [detailTripId, setDetailTripId] = useState<string | null>(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showSpotsModal, setShowSpotsModal] = useState(false);

  // Map & Route state (mặc định nền sáng/trắng; trên mobile ẩn mặc định, bấm xem mới hiện)
  const [mapIsDark, setMapIsDark] = useState(false);
  const [showMobileMap, setShowMobileMap] = useState(false);
  const [mapPickMode, setMapPickMode] = useState(false);
  const [activeRoutePlaceId, setActiveRoutePlaceId] = useState<string | null>(null);
  const [activeRouteDay, setActiveRouteDay] = useState<string | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [focusHotelTrigger, setFocusHotelTrigger] = useState(0);
  const [focusPlaceTrigger, setFocusPlaceTrigger] = useState(0);
  const [legStatsCache, setLegStatsCache] = useState<
    Record<string, { distanceKm: number; durationMin: number }>
  >({});

  // Hotel Search & Edit
  const [hotelQuery, setHotelQuery] = useState('');
  const [hotelSearching, setHotelSearching] = useState(false);
  const [hotelResults, setHotelResults] = useState<GeocodeResult[] | null>(null);
  const [hotelError, setHotelError] = useState<string | null>(null);
  const [isEditingHotel, setIsEditingHotel] = useState(false);
  const [editHotelName, setEditHotelName] = useState('');
  const [editHotelCost, setEditHotelCost] = useState('0');
  const [editHotelGmaps, setEditHotelGmaps] = useState('');

  // Place Search & Add Form
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeResults, setPlaceResults] = useState<GeocodeResult[] | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [previewSearchItem, setPreviewSearchItem] = useState<{
    item: GeocodeResult;
    idx: number;
  } | null>(null);

  const [pendingPlace, setPendingPlace] = useState<PendingPlace | null>(null);
  const [showAddPlaceForm, setShowAddPlaceForm] = useState(false);
  const [addPlaceTitle, setAddPlaceTitle] = useState('');
  const [addPlaceName, setAddPlaceName] = useState('');
  const [addPlaceDay, setAddPlaceDay] = useState('Ngày 1');
  const [addPlaceTag, setAddPlaceTag] = useState('Vui chơi');
  const [addPlaceCost, setAddPlaceCost] = useState('200000');
  const [addPlaceRating, setAddPlaceRating] = useState('4.7');
  const [addPlaceTimeStart, setAddPlaceTimeStart] = useState('08:30');
  const [addPlaceTimeEnd, setAddPlaceTimeEnd] = useState('11:00');
  const [addPlaceDuration, setAddPlaceDuration] = useState('2 giờ 30 phút');
  const [addPlaceGmaps, setAddPlaceGmaps] = useState('');
  const [addPlaceNote, setAddPlaceNote] = useState('');
  const [isAddingPlace, setIsAddingPlace] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [routeCalcStatus, setRouteCalcStatus] = useState<string>('');
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  // Itinerary Date Range Edit
  const [isEditingDateRange, setIsEditingDateRange] = useState(false);
  const [editDateRangeVal, setEditDateRangeVal] = useState('');

  // Pool picker
  const [poolSpotId, setPoolSpotId] = useState('');
  const [poolSpotDay, setPoolSpotDay] = useState('Ngày 1');

  // Inline Place Edit & Drag
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [editPlaceDraft, setEditPlaceDraft] = useState<{
    day: string;
    tag: string;
    cost: string;
    rating: string;
    timeStart: string;
    timeEnd: string;
    playDuration: string;
    gmapsUrl: string;
    note: string;
  }>({
    day: 'Ngày 1',
    tag: 'Vui chơi',
    cost: '0',
    rating: '4.5',
    timeStart: '',
    timeEnd: '',
    playDuration: '',
    gmapsUrl: '',
    note: '',
  });
  const [draggedPlaceId, setDraggedPlaceId] = useState<string | null>(null);

  const activeTrip =
    trips.find((t) => t.id === activeTripId) || trips[0] || null;
  const detailTrip =
    trips.find((t) => t.id === detailTripId) || null;

  // Escape key closes local modals
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowAddTripModal(false);
        setDetailTripId(null);
        setShowBudgetModal(false);
        setShowSpotsModal(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Overview stats
  let totalChecklistItems = 0;
  let doneChecklistItems = 0;
  trips.forEach((t) => {
    if (Array.isArray(t.checklist)) {
      totalChecklistItems += t.checklist.length;
      doneChecklistItems += t.checklist.filter((i) => i.done).length;
    }
  });
  const checklistPercent =
    totalChecklistItems > 0
      ? Math.round((doneChecklistItems / totalChecklistItems) * 100)
      : 0;

  function openWorkspace(tripId: string) {
    router.push(`/chuyen-di/${encodeURIComponent(tripId)}`);
  }

  function backToOverview() {
    router.push('/');
  }

  async function handleSearchHotels(e: React.FormEvent) {
    e.preventDefault();
    const q = hotelQuery.trim();
    if (!q) return;
    setHotelSearching(true);
    setHotelError(null);
    setHotelResults([]);
    try {
      const res = await geocodeNominatim(q);
      setHotelResults(res);
    } catch {
      setHotelError('Lỗi kết nối API tìm kiếm. Vui lòng thử lại.');
    } finally {
      setHotelSearching(false);
    }
  }

  async function selectHotelFromSearch(item: GeocodeResult) {
    if (!activeTrip) return;
    const lat = parseFloat(String(item.lat));
    const lon = parseFloat(String(item.lon));
    const nextHotel = {
      name: item.display_name.split(',')[0],
      displayName: item.display_name,
      lat,
      lon,
      cost: activeTrip.baseHotel?.cost ?? 0,
      gmapsUrl: activeTrip.baseHotel?.gmapsUrl ?? '',
    };

    setHotelSearching(true);
    setHotelError(null);
    try {
      const places = activeTrip.places || [];
      const updatedPlaces: TripPlace[] = [...places];
      const BATCH_SIZE = 4;
      for (let i = 0; i < places.length; i += BATCH_SIZE) {
        const batch = places.slice(i, i + BATCH_SIZE);
        const resolved = await Promise.all(
          batch.map(async (p) => {
            if (hasValidCoords(p)) {
              const osrm = await fetchOSRMRoute(lat, lon, p.lat, p.lon);
              return {
                ...p,
                distanceKm: osrm.distanceKm,
                durationMin: osrm.durationMin,
                routeCoords: osrm.coords,
              };
            }
            return p;
          })
        );
        resolved.forEach((p, idx) => {
          updatedPlaces[i + idx] = p;
        });
      }

      await onUpdateTrip({
        ...activeTrip,
        baseHotel: nextHotel,
        places: updatedPlaces,
      });
      setHotelResults(null);
      setLegStatsCache({});
      setFocusHotelTrigger((c) => c + 1);
    } catch (err) {
      setHotelError(
        err instanceof Error ? err.message : 'Không thể cập nhật chỗ ở mới.'
      );
    } finally {
      setHotelSearching(false);
    }
  }

  function startEditHotel() {
    if (!activeTrip?.baseHotel) return;
    const autoGmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${activeTrip.baseHotel.name} ${activeTrip.baseHotel.lat},${activeTrip.baseHotel.lon}`
    )}`;
    setEditHotelName(activeTrip.baseHotel.name || '');
    setEditHotelCost(String(activeTrip.baseHotel.cost || 0));
    setEditHotelGmaps(activeTrip.baseHotel.gmapsUrl || autoGmaps);
    setIsEditingHotel(true);
  }

  async function saveEditHotel(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTrip?.baseHotel) return;
    await onUpdateTrip({
      ...activeTrip,
      baseHotel: {
        ...activeTrip.baseHotel,
        name: editHotelName.trim() || activeTrip.baseHotel.name,
        cost: Math.max(0, Number(editHotelCost) || 0),
        gmapsUrl: editHotelGmaps.trim(),
      },
    });
    setIsEditingHotel(false);
  }

  async function handleSearchPlaces(e: React.FormEvent) {
    e.preventDefault();
    const q = placeQuery.trim();
    if (!q) return;
    setPlaceSearching(true);
    setPlaceError(null);
    setPlaceResults([]);
    try {
      const res = await geocodeNominatim(q);
      setPlaceResults(res);
    } catch {
      setPlaceError('Lỗi kết nối API tìm kiếm. Vui lòng thử lại.');
    } finally {
      setPlaceSearching(false);
    }
  }

  async function selectPlaceForForm(
    name: string,
    displayName: string,
    lat: number,
    lon: number
  ) {
    setPreviewSearchItem(null);
    setPlaceResults(null);
    setShowAddPlaceForm(true);
    setAddPlaceTitle(name);
    setAddPlaceName(name);
    const autoUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${name} ${lat},${lon}`
    )}`;
    setAddPlaceGmaps(autoUrl);
    setAddPlaceNote('');

    const basePending: PendingPlace = {
      name,
      displayName,
      lat,
      lon,
      distanceKm: null,
      durationMin: null,
      routeCoords: null,
    };
    setPendingPlace(basePending);

    if (hasValidCoords(activeTrip?.baseHotel)) {
      setIsCalculatingRoute(true);
      setRouteCalcStatus('Đang gọi Geoapify tính khoảng cách từ chỗ ở...');
      const osrm = await fetchOSRMRoute(
        activeTrip.baseHotel.lat,
        activeTrip.baseHotel.lon,
        lat,
        lon
      );
      setIsCalculatingRoute(false);
      setPendingPlace({
        ...basePending,
        distanceKm: osrm.distanceKm,
        durationMin: osrm.durationMin,
        routeCoords: osrm.coords,
      });
      setRouteCalcStatus(
        `Cách chỗ ở ${osrm.distanceKm} km (~${osrm.durationMin} phút lái xe)`
      );
    } else {
      setIsCalculatingRoute(false);
      setRouteCalcStatus('Chưa ghim chỗ ở để tính khoảng cách');
    }
  }

  const handleSelectPreviewSearch = useCallback(
    (idx: number) => {
      if (!placeResults?.[idx]) return;
      const item = placeResults[idx];
      const shortName = item.name || item.display_name.split(',')[0];
      selectPlaceForForm(
        shortName,
        item.display_name,
        parseFloat(String(item.lat)),
        parseFloat(String(item.lon))
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placeResults, activeTrip]
  );

  const handlePickPointFromMap = useCallback(
    (pt: PickedPoint) => {
      setMapPickMode(false);
      selectPlaceForForm(pt.name, pt.displayName, pt.lat, pt.lon);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTrip]
  );

  function openManualAddPlaceForDay(day: string) {
    setPendingPlace(null);
    setAddPlaceDay(day);
    setAddPlaceTitle(`Thêm địa điểm thủ công (${day})`);
    setAddPlaceName('');
    setAddPlaceGmaps('');
    setAddPlaceNote('');
    setIsCalculatingRoute(false);
    setRouteCalcStatus('Tự nhập toàn bộ thông tin địa điểm (không cần tìm kiếm bản đồ)');
    setShowAddPlaceForm(true);
  }

  async function handleAddPlaceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTrip || isAddingPlace) return;
    const placeName = addPlaceName.trim() || pendingPlace?.name || '';
    if (!placeName) return;

    const computedDur =
      addPlaceDuration.trim() ||
      calcDurationLabel(addPlaceTimeStart, addPlaceTimeEnd);

    const newPlace: TripPlace = {
      id: `pl-${Date.now()}`,
      name: placeName,
      displayName: pendingPlace?.displayName || placeName,
      lat: pendingPlace?.lat ?? null,
      lon: pendingPlace?.lon ?? null,
      day: addPlaceDay,
      tag: addPlaceTag || 'Vui chơi',
      timeStart: addPlaceTimeStart.trim(),
      timeEnd: addPlaceTimeEnd.trim(),
      playDuration: computedDur,
      cost: Number(addPlaceCost) || 0,
      rating: Math.min(5, Math.max(1, parseFloat(addPlaceRating) || 4.5)),
      gmapsUrl: addPlaceGmaps.trim(),
      note: addPlaceNote.trim(),
      distanceKm: pendingPlace?.distanceKm ?? null,
      durationMin: pendingPlace?.durationMin ?? null,
      routeCoords: pendingPlace?.routeCoords ?? null,
    };

    setIsAddingPlace(true);
    try {
      await onUpdateTrip({
        ...activeTrip,
        places: [...(activeTrip.places || []), newPlace],
      });
    } finally {
      setIsAddingPlace(false);
    }
    setActiveRouteDay(null);
    setActiveRoutePlaceId(newPlace.id);
    setShowAddPlaceForm(false);
    setPendingPlace(null);
    setPlaceQuery('');
  }

  async function handleAddPoolSpotToItinerary(spot: SpotPoolItem, day: string) {
    if (!activeTrip) return;
    let distanceKm: number | null = null;
    let durationMin: number | null = null;
    let routeCoords: [number, number][] | null = null;

    if (hasValidCoords(spot) && hasValidCoords(activeTrip.baseHotel)) {
      const osrm = await fetchOSRMRoute(
        activeTrip.baseHotel.lat,
        activeTrip.baseHotel.lon,
        spot.lat,
        spot.lon
      );
      distanceKm = osrm.distanceKm;
      durationMin = osrm.durationMin;
      routeCoords = osrm.coords;
    }

    const newPlace: TripPlace = {
      id: `pl-${Date.now()}`,
      name: spot.name,
      displayName: spot.name,
      lat: spot.lat ?? null,
      lon: spot.lon ?? null,
      day: day || 'Ngày 1',
      tag: spot.tag || 'Vui chơi',
      timeStart: '',
      timeEnd: '',
      playDuration: '',
      cost: Number(spot.cost) || 0,
      rating: Number(spot.rating) || 4.8,
      gmapsUrl: spot.gmapsUrl || '',
      note: spot.note || '',
      distanceKm,
      durationMin,
      routeCoords,
    };

    await onUpdateTrip({
      ...activeTrip,
      places: [...(activeTrip.places || []), newPlace],
    });
    if (hasValidCoords(newPlace)) {
      setActiveRouteDay(null);
      setActiveRoutePlaceId(newPlace.id);
    }
  }

  function handleAddSelectedPoolSpot() {
    if (!activeTrip || !poolSpotId) {
      alert(
        'Vui lòng chọn 1 địa điểm từ danh sách (hoặc thêm mới trong nút "Địa điểm & Ăn uống" ở trên).'
      );
      return;
    }
    const spot = (activeTrip.spotPool || []).find((s) => s.id === poolSpotId);
    if (spot) {
      handleAddPoolSpotToItinerary(spot, poolSpotDay);
    }
  }

  async function handleDeletePlace(placeId: string) {
    if (!activeTrip) return;
    await onUpdateTrip({
      ...activeTrip,
      places: (activeTrip.places || []).filter((p) => p.id !== placeId),
    });
    if (activeRoutePlaceId === placeId) setActiveRoutePlaceId(null);
  }

  function startEditPlace(p: TripPlace) {
    const autoUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${p.name} ${p.lat ?? ''},${p.lon ?? ''}`
    )}`;
    setEditingPlaceId(p.id);
    setEditPlaceDraft({
      day: p.day || 'Ngày 1',
      tag: p.tag || 'Vui chơi',
      cost: String(p.cost || 0),
      rating: String(p.rating || 4.5),
      timeStart: p.timeStart || '',
      timeEnd: p.timeEnd || '',
      playDuration: p.playDuration || calcDurationLabel(p.timeStart, p.timeEnd),
      gmapsUrl: p.gmapsUrl || autoUrl,
      note: p.note || '',
    });
  }

  async function saveEditPlace(e: React.FormEvent, placeId: string) {
    e.preventDefault();
    if (!activeTrip) return;
    const nextPlaces = (activeTrip.places || []).map((p) =>
      p.id === placeId
        ? {
            ...p,
            day: editPlaceDraft.day || p.day,
            tag: editPlaceDraft.tag || 'Vui chơi',
            timeStart: editPlaceDraft.timeStart.trim(),
            timeEnd: editPlaceDraft.timeEnd.trim(),
            playDuration: editPlaceDraft.playDuration.trim(),
            cost: Math.max(0, Number(editPlaceDraft.cost) || 0),
            rating: Math.min(
              5,
              Math.max(1, parseFloat(editPlaceDraft.rating) || 4.5)
            ),
            gmapsUrl: editPlaceDraft.gmapsUrl.trim(),
            note: editPlaceDraft.note.trim(),
          }
        : p
    );
    await onUpdateTrip({ ...activeTrip, places: nextPlaces });
    setLegStatsCache({});
    setEditingPlaceId(null);
  }

  async function movePlaceOrder(placeId: string, direction: -1 | 1) {
    if (!activeTrip) return;
    const places = [...(activeTrip.places || [])];
    const idx = places.findIndex((p) => p.id === placeId);
    if (idx === -1) return;
    const currentDay = places[idx].day || 'Ngày 1';

    const sameDayIndices = places
      .map((p, i) => ((p.day || 'Ngày 1') === currentDay ? i : -1))
      .filter((i) => i !== -1);
    const posInDay = sameDayIndices.indexOf(idx);
    const targetPos = posInDay + direction;
    if (targetPos < 0 || targetPos >= sameDayIndices.length) return;

    const swapIdx = sameDayIndices[targetPos];
    const temp = places[idx];
    places[idx] = places[swapIdx];
    places[swapIdx] = temp;

    await onUpdateTrip({ ...activeTrip, places });
  }

  async function handleDropPlace(targetPlaceId: string) {
    if (!activeTrip || !draggedPlaceId || draggedPlaceId === targetPlaceId) {
      setDraggedPlaceId(null);
      return;
    }
    const places = [...(activeTrip.places || [])];
    const fromIdx = places.findIndex((p) => p.id === draggedPlaceId);
    const toIdx = places.findIndex((p) => p.id === targetPlaceId);
    setDraggedPlaceId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const targetDay = places[toIdx].day || 'Ngày 1';
    const [moved] = places.splice(fromIdx, 1);
    moved.day = targetDay;
    const insertIdx = places.findIndex((p) => p.id === targetPlaceId);
    places.splice(insertIdx, 0, moved);

    await onUpdateTrip({ ...activeTrip, places });
  }

  function getLegStats(
    fromPt: { lat?: number | null; lon?: number | null },
    toPt: { lat?: number | null; lon?: number | null }
  ) {
    if (!fromPt?.lat || !fromPt?.lon || !toPt?.lat || !toPt?.lon) return null;
    const key = `${fromPt.lat},${fromPt.lon}->${toPt.lat},${toPt.lon}`;
    if (legStatsCache[key]) return legStatsCache[key];
    const km = Number(
      (haversineKm(fromPt.lat, fromPt.lon, toPt.lat, toPt.lon) * 1.25).toFixed(1)
    );
    return {
      distanceKm: km,
      durationMin: Math.max(1, Math.round(km * 1.8)),
    };
  }

  const handleLegStatsResolved = useCallback(
    (resolved: Record<string, { distanceKm: number; durationMin: number }>) => {
      setLegStatsCache((prev) => {
        const merged = { ...prev, ...resolved };
        const keys = Object.keys(merged);
        if (keys.length <= 100) return merged;
        const trimmed: Record<string, { distanceKm: number; durationMin: number }> =
          {};
        keys.slice(keys.length - 100).forEach((k) => {
          trimmed[k] = merged[k];
        });
        return trimmed;
      });
    },
    []
  );

  async function moveTripOrder(tripIdx: number, delta: -1 | 1) {
    const targetIdx = tripIdx + delta;
    if (targetIdx < 0 || targetIdx >= trips.length) return;
    const reordered = [...trips];
    const [moved] = reordered.splice(tripIdx, 1);
    reordered.splice(targetIdx, 0, moved);
    await Promise.all(
      reordered.map((t, idx) => onUpdateTrip({ ...t, sort_order: idx + 1 }))
    );
  }

  // Group active trip places by day
  const placesByDay: Record<string, TripPlace[]> = {};
  (activeTrip?.places || []).forEach((p) => {
    const d = p.day || 'Ngày 1';
    if (!placesByDay[d]) placesByDay[d] = [];
    placesByDay[d].push(p);
  });
  const sortedDays = Object.keys(placesByDay).sort((a, b) =>
    a.localeCompare(b, 'vi', { numeric: true })
  );

  const selectedPlace =
    activeRoutePlaceId && !activeRouteDay
      ? (activeTrip?.places || []).find((p) => p.id === activeRoutePlaceId) ??
        null
      : null;
  const selectedPlaceOrder = selectedPlace
    ? (placesByDay[selectedPlace.day || 'Ngày 1'] || []).findIndex(
        (p) => p.id === selectedPlace.id
      ) + 1
    : 0;

  const activeTotals = calculatePlannedTotals(activeTrip);
  const activePlacesCost = activeTotals.playCost + activeTotals.foodCost;
  const activeHotelCost = activeTotals.hotelCost;
  const activeExtraCost = activeTotals.extraTotal;
  const activeTotalCost = activeTotals.grandTotal;
  const dayOptions = getDayOptions(activeTrip);

  const activeChecklist = activeTrip?.checklist || [];
  const activeChecklistDone = activeChecklist.filter((i) => i.done).length;

  return (
    <section id="section-travel" className="tab-panel">
      {/* VIEW 1: OVERVIEW */}
      {viewMode === 'overview' && (
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-matte-900/90 p-6 sm:p-8 mb-8">
            <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sport-orange/10 blur-3xl pointer-events-none" />
            <div className="absolute right-24 -bottom-16 w-56 h-56 rounded-full bg-sport-cyan/10 blur-3xl pointer-events-none" />

            <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sport-orange/15 border border-sport-orange/30 text-sport-orange text-xs font-bold uppercase tracking-wider mb-3">
                  <i className="fa-solid fa-compass" />
                  <span>Travel &amp; Roadtrip Planner</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Nhật Ký Lên Đường &amp;{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-sport-orange to-sport-cyanBright">
                    Kế Hoạch Xê Dịch
                  </span>
                </h1>
                <p className="text-gray-400 text-sm sm:text-base mt-2 max-w-2xl">
                  Quản lý lịch trình từng ngày, dự toán chi phí và tích chọn checklist
                  đồ dùng chuẩn bị trước mỗi chuyến đi. Dữ liệu đồng bộ trực tiếp qua
                  Supabase PostgreSQL.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddTripModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 text-white font-bold text-sm shadow-glow-orange transition-all duration-200 active:scale-95"
                >
                  <i className="fa-solid fa-plus" />
                  <span>Thêm Kế Hoạch Mới</span>
                </button>
              </div>
            </div>

            <div className="relative grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/10">
              <div className="bg-matte-850/80 rounded-xl p-3.5 border border-white/5">
                <p className="text-xs text-gray-400">Tổng số chuyến đi</p>
                <p className="text-xl font-extrabold text-white font-mono mt-0.5">
                  {trips.length}
                </p>
              </div>
              <div className="bg-matte-850/80 rounded-xl p-3.5 border border-white/5">
                <p className="text-xs text-gray-400">Checklist đã chuẩn bị</p>
                <p className="text-xl font-extrabold text-sport-cyanBright font-mono mt-0.5">
                  {checklistPercent}% ({doneChecklistItems}/{totalChecklistItems})
                </p>
              </div>
              <div className="bg-matte-850/80 rounded-xl p-3.5 border border-white/5 col-span-2 sm:col-span-1">
                <p className="text-xs text-gray-400">Trạng thái lưu trữ</p>
                <p className="text-sm font-bold text-emerald-400 flex items-center gap-1.5 mt-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Supabase Cloud Active
                </p>
              </div>
            </div>
          </div>

          {uploadError && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300 flex items-center justify-between gap-2">
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="text-rose-200 hover:text-white"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trips.length === 0 ? (
              <div className="col-span-full py-16 text-center rounded-2xl border border-dashed border-white/15 bg-matte-900/50">
                <i className="fa-solid fa-map text-4xl text-gray-600 mb-3" />
                <p className="text-gray-300 font-semibold">
                  Chưa có kế hoạch chuyến đi nào.
                </p>
                <p className="text-gray-500 text-sm mt-1">
                  Hãy bấm &quot;+ Thêm Kế Hoạch Mới&quot; để bắt đầu hành trình!
                </p>
              </div>
            ) : (
              trips.map((trip, tripIdx) => {
                const doneCount = trip.checklist
                  ? trip.checklist.filter((i) => i.done).length
                  : 0;
                const totalCount = trip.checklist ? trip.checklist.length : 0;
                const progress =
                  totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
                const { grandTotal: computedTotal } = calculatePlannedTotals(trip);
                const displayCost =
                  computedTotal > 0
                    ? `${computedTotal.toLocaleString('vi-VN')} VNĐ`
                    : trip.cost || '0 VNĐ';
                const summaryText = trip.places?.length
                  ? trip.places
                      .map((p) => p.name)
                      .slice(0, 3)
                      .join(' • ')
                  : trip.itinerary?.[0] ||
                    'Nhấn để mở bản đồ & lịch trình chi tiết.';

                return (
                  <article
                    key={trip.id}
                    className="group relative flex flex-col rounded-2xl bg-matte-900 border border-white/10 overflow-hidden hover:border-sport-orange/60 hover:shadow-glow-orange transition-all duration-300"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => openWorkspace(trip.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openWorkspace(trip.id);
                        }
                      }}
                      className="relative h-52 overflow-hidden cursor-pointer"
                    >
                      <Image
                        src={trip.image || FALLBACK_IMAGE}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_IMAGE;
                        }}
                        alt={trip.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-matte-900 via-matte-900/20 to-transparent" />
                      <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5">
                        <i className="fa-regular fa-calendar text-sport-orange" />
                        <span>{trip.date}</span>
                      </div>
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        {trips.length > 1 && (
                          <>
                            <button
                              type="button"
                              disabled={tripIdx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                void moveTripOrder(tripIdx, -1);
                              }}
                              title="Chuyển lên trước"
                              aria-label="Chuyển chuyến đi lên trước"
                              className="w-8 h-8 rounded-lg bg-black/65 hover:bg-sport-orange disabled:opacity-35 text-gray-200 hover:text-white flex items-center justify-center border border-white/10 transition-colors"
                            >
                              <i className="fa-solid fa-arrow-left text-xs" />
                            </button>
                            <button
                              type="button"
                              disabled={tripIdx === trips.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                void moveTripOrder(tripIdx, 1);
                              }}
                              title="Chuyển xuống sau"
                              aria-label="Chuyển chuyến đi xuống sau"
                              className="w-8 h-8 rounded-lg bg-black/65 hover:bg-sport-orange disabled:opacity-35 text-gray-200 hover:text-white flex items-center justify-center border border-white/10 transition-colors"
                            >
                              <i className="fa-solid fa-arrow-right text-xs" />
                            </button>
                          </>
                        )}
                        <label
                          onClick={(e) => e.stopPropagation()}
                          title="Đổi ảnh minh họa chuyến đi"
                          className="w-8 h-8 rounded-lg bg-black/65 hover:bg-sport-cyan text-gray-200 hover:text-matte-950 flex items-center justify-center border border-white/10 cursor-pointer transition-colors"
                        >
                          <i className="fa-solid fa-camera text-xs" />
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
                                await onUpdateTrip({ ...trip, image: dataUrl });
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTrip(trip.id);
                          }}
                          title="Xóa chuyến đi"
                          className="w-8 h-8 rounded-lg bg-black/65 hover:bg-red-500 text-gray-300 hover:text-white flex items-center justify-center border border-white/10 transition-colors"
                        >
                          <i className="fa-solid fa-trash-can text-xs" />
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => openWorkspace(trip.id)}
                      className="flex-1 p-5 flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <h3 className="text-lg font-extrabold text-white group-hover:text-sport-orange transition-colors line-clamp-2">
                          {trip.title}
                        </h3>
                        <p className="text-xs text-gray-400 mt-2 line-clamp-2 leading-relaxed">
                          {summaryText}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-white/10 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-400">Dự toán chi phí</span>
                          <span className="font-mono font-bold text-sport-cyanBright">
                            {displayCost}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-gray-400 flex items-center gap-1">
                              <i className="fa-solid fa-check-double text-sport-orange" />
                              Checklist chuẩn bị
                            </span>
                            <span className="font-mono text-gray-300">
                              {doneCount}/{totalCount}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-matte-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-sport-orange to-sport-cyanBright transition-all duration-300"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs font-bold text-sport-orange">
                          <span>Xem lịch trình &amp; Bản đồ</span>
                          <i className="fa-solid fa-arrow-right group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: 2-COLUMN WORKSPACE */}
      {viewMode === 'workspace' && (
        <div>
          <div className="rounded-2xl border border-white/10 bg-matte-900/90 p-4 sm:p-5 mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={backToOverview}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-matte-800 hover:bg-matte-700 text-white border border-white/15 text-xs font-bold transition-all shrink-0 w-fit"
                >
                  <i className="fa-solid fa-arrow-left text-sport-orange" />
                  <span>Quay lại</span>
                </button>
                <select
                  value={activeTrip?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (nextId) {
                      router.push(`/chuyen-di/${encodeURIComponent(nextId)}`);
                    }
                  }}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-matte-850 border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sport-orange"
                >
                  {trips.length === 0 ? (
                    <option value="">Chưa có chuyến đi</option>
                  ) : (
                    trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))
                  )}
                </select>
                <span className="text-xs font-mono text-gray-400 shrink-0">
                  {activeTrip?.date || ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => activeTrip && setDetailTripId(activeTrip.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2.5 rounded-xl bg-matte-800 hover:bg-matte-700 text-sport-cyanBright border border-sport-cyan/30 text-[11px] sm:text-xs font-bold transition-all"
                >
                  <i className="fa-solid fa-calendar-days" />
                  <span className="truncate">
                    Lịch trình ({activeChecklistDone}/{activeChecklist.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => activeTrip && setShowSpotsModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2.5 rounded-xl bg-matte-800 hover:bg-matte-700 text-amber-300 border border-amber-500/30 text-[11px] sm:text-xs font-bold transition-all"
                >
                  <i className="fa-solid fa-utensils" />
                  <span className="truncate">Địa điểm &amp; Ăn uống</span>
                </button>
                <button
                  type="button"
                  onClick={() => activeTrip && setShowBudgetModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 text-white text-[11px] sm:text-sm font-bold shadow-glow-orange transition-all"
                >
                  <i className="fa-solid fa-calculator" />
                  <span className="truncate">Chi phí dự kiến</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!activeTrip) return;
                    const id = activeTrip.id;
                    const deleted = await onDeleteTrip(id);
                    if (deleted !== false) router.push('/');
                  }}
                  title="Xóa chuyến đi đang chọn"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 text-[11px] sm:text-xs font-bold transition-all"
                >
                  <i className="fa-solid fa-trash-can" />
                  <span className="sm:hidden">Xóa chuyến đi</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2-Column Main Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-6 space-y-5">
              {/* 1. Base Hotel */}
              <div className="rounded-2xl border border-white/10 bg-matte-900/95 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-2">
                    <i className="fa-solid fa-hotel" />
                    <span>Khu Vực Lưu Trú (Điểm Gốc)</span>
                  </h2>
                  <span className="text-[11px] text-gray-400">
                    Ghim đỏ trên bản đồ
                  </span>
                </div>

                <form onSubmit={handleSearchHotels} className="flex gap-2">
                  <div className="relative flex-1">
                    <i className="fa-solid fa-bed absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                    <input
                      type="text"
                      value={hotelQuery}
                      onChange={(e) => setHotelQuery(e.target.value)}
                      placeholder="Tìm khách sạn/homestay (VD: Khách sạn Trùng Khánh, Tam Cốc...)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={hotelSearching}
                    className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold transition-all shrink-0"
                  >
                    {hotelSearching ? 'Đang tìm...' : 'Tìm chỗ ở'}
                  </button>
                </form>

                {(hotelSearching || hotelError || hotelResults) && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-xl bg-matte-950/90 border border-white/10 p-2">
                    {hotelSearching && (
                      <p className="text-xs text-gray-400 p-2">
                        <i className="fa-solid fa-spinner fa-spin mr-1.5" />
                        Đang tìm kiếm địa điểm thực tế...
                      </p>
                    )}
                    {hotelError && (
                      <p className="text-xs text-rose-400 p-2">{hotelError}</p>
                    )}
                    {!hotelSearching &&
                      !hotelError &&
                      hotelResults &&
                      hotelResults.length === 0 && (
                        <p className="text-xs text-gray-400 p-2">
                          Không tìm thấy địa điểm phù hợp. Thử nhập chi tiết hơn!
                        </p>
                      )}
                    {!hotelSearching &&
                      hotelResults &&
                      hotelResults.map((item, idx) => (
                        <button
                          key={`${item.lat}-${item.lon}-${idx}`}
                          type="button"
                          onClick={() => selectHotelFromSearch(item)}
                          className="w-full text-left p-2.5 rounded-lg bg-matte-900 hover:bg-rose-500/15 border border-white/5 hover:border-rose-400/40 transition-colors"
                        >
                          <p className="text-xs font-bold text-white">
                            {item.display_name.split(',')[0]}
                          </p>
                          <p className="text-[11px] text-gray-400 truncate">
                            {item.display_name}
                          </p>
                        </button>
                      ))}
                  </div>
                )}

                {!activeTrip?.baseHotel ? (
                  <div className="p-3.5 rounded-xl bg-matte-850 border border-rose-500/30 flex items-center gap-2.5 text-xs text-gray-400">
                    <i className="fa-solid fa-circle-info text-rose-400" />
                    <span>
                      Chưa thiết lập chỗ ở. Hãy tìm và chọn Khách sạn / Homestay ở
                      trên.
                    </span>
                  </div>
                ) : isEditingHotel ? (
                  <div className="p-4 rounded-xl bg-matte-850 border border-rose-400/60 space-y-3">
                    <form onSubmit={saveEditHotel} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-rose-400">
                          Chỉnh sửa thông tin lưu trú
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingHotel(false)}
                          className="text-gray-400 hover:text-white text-xs"
                        >
                          <i className="fa-solid fa-xmark" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] uppercase text-gray-400 mb-1">
                            Tên khách sạn / Homestay
                          </label>
                          <input
                            type="text"
                            required
                            value={editHotelName}
                            onChange={(e) => setEditHotelName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none focus:border-rose-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase text-gray-400 mb-1">
                            Chi phí lưu trú (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50000}
                            value={editHotelCost}
                            onChange={(e) => setEditHotelCost(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-rose-400"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                          Link Google Maps cụ thể
                        </label>
                        <input
                          type="url"
                          value={editHotelGmaps}
                          onChange={(e) => setEditHotelGmaps(e.target.value)}
                          placeholder="https://www.google.com/maps/..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs text-emerald-400 focus:outline-none focus:border-rose-400"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingHotel(false)}
                          className="px-3 py-1.5 rounded-lg bg-matte-800 text-gray-300 text-xs font-semibold"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold"
                        >
                          Lưu chỗ ở
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-matte-850 border border-rose-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-hotel" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white truncate">
                            {activeTrip.baseHotel.name}
                          </p>
                          <p className="text-[11px] text-gray-400 truncate">
                            {activeTrip.baseHotel.displayName || ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={startEditHotel}
                          title="Chỉnh sửa chi phí & Google Maps chỗ ở"
                          className="px-2 py-1.5 rounded-lg bg-matte-900 hover:bg-matte-800 text-gray-300 hover:text-sport-cyanBright border border-white/10 text-[11px] font-bold transition-colors"
                        >
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFocusHotelTrigger((c) => c + 1);
                            setShowMobileMap(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white text-[11px] font-bold transition-colors"
                        >
                          Xem vị trí
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-xs">
                      <span className="font-mono font-bold text-emerald-400">
                        <i className="fa-solid fa-wallet mr-1" />
                        Chi phí lưu trú:{' '}
                        {Number(activeTrip.baseHotel.cost || 0).toLocaleString(
                          'vi-VN'
                        )}{' '}
                        VNĐ
                      </span>
                      <a
                        href={
                          sanitizeHttpUrl(activeTrip.baseHotel.gmapsUrl) ||
                          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${activeTrip.baseHotel.name} ${activeTrip.baseHotel.lat},${activeTrip.baseHotel.lon}`
                          )}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold transition-colors"
                      >
                        <i className="fa-brands fa-google mr-1" />
                        Google Maps Chỗ Ở
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Search Places */}
              <div className="rounded-2xl border border-white/10 bg-matte-900/95 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2">
                    <i className="fa-solid fa-magnifying-glass-location" />
                    <span>Tìm Kiếm Địa Điểm Đi Chơi</span>
                  </h2>
                  <span className="text-[11px] text-gray-400">
                    Geoapify Maps &amp; Routing
                  </span>
                </div>

                <form onSubmit={handleSearchPlaces} className="flex gap-2">
                  <div className="relative flex-1">
                    <i className="fa-solid fa-location-dot absolute left-3.5 top-1/2 -translate-y-1/2 text-sport-cyanBright text-xs" />
                    <input
                      type="text"
                      value={placeQuery}
                      onChange={(e) => setPlaceQuery(e.target.value)}
                      placeholder="Nhập tên địa điểm (VD: Hồng Nhai Động, Tràng An, Hồ Gươm...)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-matte-850 border border-white/10 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={placeSearching}
                    className="px-4 py-2.5 rounded-xl bg-sport-cyan hover:bg-sport-cyanBright text-matte-950 text-xs font-extrabold transition-all shrink-0"
                  >
                    {placeSearching ? '...' : 'Tìm'}
                  </button>
                </form>

                {(placeSearching || placeError || placeResults) && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto rounded-xl bg-matte-950/90 border border-white/10 p-2">
                    {placeSearching && (
                      <p className="text-xs text-gray-400 p-2">
                        <i className="fa-solid fa-spinner fa-spin mr-1.5" />
                        Đang tìm địa điểm qua Geoapify...
                      </p>
                    )}
                    {placeError && (
                      <p className="text-xs text-rose-400 p-2">{placeError}</p>
                    )}
                    {!placeSearching &&
                      !placeError &&
                      placeResults &&
                      placeResults.length === 0 && (
                        <p className="text-xs text-gray-400 p-2">
                          Không tìm thấy địa điểm. Hãy thử từ khóa khác!
                        </p>
                      )}
                    {!placeSearching &&
                      placeResults &&
                      placeResults.map((item, idx) => {
                        const shortName = item.display_name.split(',')[0];
                        const isPreview = previewSearchItem?.idx === idx;
                        return (
                          <div
                            key={`${item.lat}-${item.lon}-${idx}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => setPreviewSearchItem({ item, idx })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setPreviewSearchItem({ item, idx });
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
                                handleSelectPreviewSearch(idx);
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

                {/* Add Selected Place Form */}
                {showAddPlaceForm && (
                  <div className="rounded-xl bg-matte-850 border border-sport-cyan/40 p-4 space-y-3 mt-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sport-cyanBright">
                          Đã chọn địa điểm
                        </span>
                        <h3 className="text-sm font-extrabold text-white mt-0.5">
                          {addPlaceTitle}
                        </h3>
                        <p className="text-xs font-mono text-amber-400 mt-1 flex items-center gap-1.5">
                          {isCalculatingRoute ? (
                            <i className="fa-solid fa-spinner fa-spin" />
                          ) : (
                            <i className="fa-solid fa-route text-emerald-400" />
                          )}
                          <span>{routeCalcStatus}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddPlaceForm(false);
                          setPendingPlace(null);
                        }}
                        className="text-gray-400 hover:text-white text-sm"
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    </div>

                    {pendingPlace && sanitizeHttpUrl(addPlaceGmaps) && (
                      <a
                        href={sanitizeHttpUrl(addPlaceGmaps)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-emerald-400 transition-colors w-full justify-center"
                      >
                        <i className="fa-brands fa-google" />
                        <span>
                          Xem đánh giá &amp; Ảnh thực tế trên Google Maps
                        </span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" />
                      </a>
                    )}

                    <form
                      onSubmit={handleAddPlaceSubmit}
                      className="space-y-3 pt-2 border-t border-white/10"
                    >
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                          Tên địa điểm *
                        </label>
                        <input
                          type="text"
                          required
                          value={addPlaceName}
                          onChange={(e) => setAddPlaceName(e.target.value)}
                          placeholder="Nhập tên địa điểm (VD: Phố cổ, Quán lẩu, Chùa...)"
                          className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Ngày đi *
                          </label>
                          <select
                            value={addPlaceDay}
                            onChange={(e) => setAddPlaceDay(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-sport-cyan"
                          >
                            {dayOptions.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Phân loại (Tag) *
                          </label>
                          <select
                            value={addPlaceTag}
                            onChange={(e) => setAddPlaceTag(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-sport-cyan"
                          >
                            {PLACE_TAGS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Chi phí (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={10000}
                            value={addPlaceCost}
                            onChange={(e) => setAddPlaceCost(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-sport-cyanBright focus:outline-none focus:border-sport-cyan"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Đánh giá (1-5)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={5}
                            step={0.1}
                            value={addPlaceRating}
                            onChange={(e) => setAddPlaceRating(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-amber-400 focus:outline-none focus:border-sport-cyan"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Giờ đến (24h)
                          </label>
                          <input
                            type="text"
                            value={addPlaceTimeStart}
                            onChange={(e) => {
                              const v = e.target.value;
                              setAddPlaceTimeStart(v);
                              const dur = calcDurationLabel(v, addPlaceTimeEnd);
                              if (dur) setAddPlaceDuration(dur);
                            }}
                            placeholder="VD: 08:30"
                            className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-white focus:outline-none focus:border-sport-cyan"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Giờ đi (24h)
                          </label>
                          <input
                            type="text"
                            value={addPlaceTimeEnd}
                            onChange={(e) => {
                              const v = e.target.value;
                              setAddPlaceTimeEnd(v);
                              const dur = calcDurationLabel(addPlaceTimeStart, v);
                              if (dur) setAddPlaceDuration(dur);
                            }}
                            placeholder="VD: 11:00"
                            className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-white focus:outline-none focus:border-sport-cyan"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                            Thời gian chơi
                          </label>
                          <input
                            type="text"
                            value={addPlaceDuration}
                            onChange={(e) => setAddPlaceDuration(e.target.value)}
                            placeholder="VD: 2 giờ, 90 phút..."
                            className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-amber-300 focus:outline-none focus:border-sport-cyan"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                          Link địa điểm cụ thể trên Google Maps (có thể chỉnh sửa)
                        </label>
                        <input
                          type="url"
                          value={addPlaceGmaps}
                          onChange={(e) => setAddPlaceGmaps(e.target.value)}
                          placeholder="https://www.google.com/maps/..."
                          className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-emerald-400 placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                          Ghi chú
                        </label>
                        <input
                          type="text"
                          value={addPlaceNote}
                          onChange={(e) => setAddPlaceNote(e.target.value)}
                          placeholder="VD: Nên đi buổi tối để ngắm đèn, đặt vé trước..."
                          className="w-full px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isAddingPlace}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-glow-orange transition-all"
                      >
                        {isAddingPlace
                          ? 'Đang thêm...'
                          : '+ Thêm Địa Điểm Vào Lịch Trình'}
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* 4. Itinerary & Cost Summary Board */}
              <div className="rounded-2xl border border-white/10 bg-matte-900/95 p-5 space-y-4">
                <div className="pb-3 border-b border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                      <i className="fa-solid fa-calendar-check text-sport-orange" />
                      <span>Bảng Tổng Hợp Lịch Trình &amp; Chi Phí</span>
                    </h2>
                    <span className="text-xs font-mono text-gray-400">
                      {(activeTrip?.places || []).length} điểm
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-sport-cyanBright font-mono font-semibold flex items-center gap-1.5">
                      <i className="fa-regular fa-calendar-range text-sport-orange" />
                      <span>
                        {activeTrip?.date
                          ? `Thời gian: ${activeTrip.date}`
                          : 'Thời gian: Chưa thiết lập'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditDateRangeVal(activeTrip?.date || '');
                        setIsEditingDateRange((prev) => !prev);
                      }}
                      className="text-[11px] text-gray-400 hover:text-sport-cyanBright font-semibold flex items-center gap-1"
                    >
                      <i className="fa-solid fa-pen-to-square" />
                      <span>Sửa thời gian</span>
                    </button>
                  </div>

                  {isEditingDateRange && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!activeTrip || !editDateRangeVal.trim()) return;
                        await onUpdateTrip({
                          ...activeTrip,
                          date: editDateRangeVal.trim(),
                        });
                        setIsEditingDateRange(false);
                      }}
                      className="flex flex-wrap items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={editDateRangeVal}
                        onChange={(e) => setEditDateRangeVal(e.target.value)}
                        placeholder="VD: Từ 12/12/2026 đến 15/12/2026"
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-matte-850 border border-sport-cyan/40 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-matte-950 text-xs font-extrabold"
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingDateRange(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-matte-800 text-gray-300 text-xs"
                      >
                        Hủy
                      </button>
                    </form>
                  )}
                </div>

                {/* Quick Add from Spot Pool */}
                <div className="p-3 rounded-xl bg-matte-850/90 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-[11px] font-extrabold text-amber-300 shrink-0 flex items-center gap-1.5">
                    <i className="fa-solid fa-utensils" />
                    <span>Từ Địa điểm &amp; Ăn uống:</span>
                  </span>
                  <select
                    value={poolSpotId}
                    onChange={(e) => setPoolSpotId(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                  >
                    {!(activeTrip?.spotPool || []).length ? (
                      <option value="">
                        -- Chưa có điểm nào (thêm ở nút Địa điểm &amp; Ăn uống) --
                      </option>
                    ) : (
                      <>
                        <option value="">
                          -- Chọn từ {(activeTrip?.spotPool || []).length} điểm đã lưu
                          --
                        </option>
                        {(activeTrip?.spotPool || []).map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.tag || 'Vui chơi'}] {s.name} (
                            {Number(s.cost || 0).toLocaleString('vi-VN')}đ)
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  <select
                    value={poolSpotDay}
                    onChange={(e) => setPoolSpotDay(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
                  >
                    {dayOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddSelectedPoolSpot}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-matte-950 text-xs font-extrabold transition-colors shrink-0"
                  >
                    + Thêm vào lịch
                  </button>
                </div>

                {/* Places grouped by day */}
                <div className="space-y-4">
                  {sortedDays.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRoutePlaceId(null);
                          setActiveRouteDay(null);
                        }}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                          !activeRouteDay
                            ? 'bg-sport-cyan text-matte-950 shadow-glow-cyan'
                            : 'bg-matte-850 text-gray-300 hover:bg-matte-800 border border-white/10'
                        }`}
                      >
                        Tất cả ({sortedDays.length} ngày)
                      </button>
                      {sortedDays.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            const nextDay = activeRouteDay === d ? null : d;
                            setActiveRoutePlaceId(null);
                            setActiveRouteDay(nextDay);
                            if (nextDay) setShowMobileMap(true);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                            activeRouteDay === d
                              ? 'bg-sport-orange text-white shadow-glow-orange'
                              : 'bg-matte-850 text-gray-300 hover:bg-matte-800 border border-white/10'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  )}

                  {sortedDays.length === 0 ? (
                    <div className="py-10 text-center rounded-xl border border-dashed border-white/10 bg-matte-850/40">
                      <i className="fa-solid fa-map-pin text-3xl text-gray-600 mb-2" />
                      <p className="text-xs text-gray-300 font-semibold">
                        Chưa có địa điểm đi chơi nào trong lịch trình.
                      </p>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Hãy tìm kiếm địa điểm ở trên và thêm vào từng ngày!
                      </p>
                    </div>
                  ) : (
                    (activeRouteDay
                      ? sortedDays.filter((d) => d === activeRouteDay)
                      : sortedDays
                    ).map((day) => {
                      const dayPlaces = placesByDay[day];
                      const daySum = dayPlaces.reduce(
                        (s, p) => s + (Number(p.cost) || 0),
                        0
                      );
                      const isDayActive = activeRouteDay === day;

                      return (
                        <div key={day} className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextDay = isDayActive ? null : day;
                                  setActiveRoutePlaceId(null);
                                  setActiveRouteDay(nextDay);
                                  if (nextDay) setShowMobileMap(true);
                                }}
                                title={`Nhấn để vẽ đường đi cả ${day} từ điểm lưu trú theo thứ tự`}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                                  isDayActive
                                    ? 'bg-sport-orange text-white shadow-glow-orange'
                                    : 'bg-sport-orange/20 hover:bg-sport-orange text-sport-orange hover:text-white border border-sport-orange/40'
                                }`}
                              >
                                <i className="fa-solid fa-route" />
                                <span>{day}</span>
                                <span className="text-[10px] font-normal opacity-90 hidden sm:inline">
                                  • Xem lộ trình ngày
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openManualAddPlaceForDay(day)}
                                title={`Thêm địa điểm mới vào ${day}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/30 text-[11px] font-bold transition-all"
                              >
                                <i className="fa-solid fa-plus text-[10px]" />
                                <span>Thêm điểm</span>
                              </button>
                            </div>
                            <span className="text-xs font-mono text-gray-400">
                              Tổng ngày:{' '}
                              <strong className="text-sport-cyanBright">
                                {daySum.toLocaleString('vi-VN')} VNĐ
                              </strong>
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {dayPlaces.map((p, idxInDay) => {
                              const isSelected = p.id === activeRoutePlaceId;
                              const isEditing = editingPlaceId === p.id;
                              const autoGmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${p.name} ${p.lat ?? ''},${p.lon ?? ''}`
                              )}`;
                              const gmapsSearchUrl =
                                sanitizeHttpUrl(p.gmapsUrl) || autoGmapsUrl;
                              const gmapsDirUrl =
                                hasValidCoords(activeTrip?.baseHotel) &&
                                hasValidCoords(p)
                                  ? `https://www.google.com/maps/dir/?api=1&origin=${activeTrip.baseHotel.lat},${activeTrip.baseHotel.lon}&destination=${p.lat},${p.lon}`
                                  : gmapsSearchUrl;
                              const distText =
                                p.distanceKm !== undefined && p.distanceKm !== null
                                  ? `Cách chỗ ở ${p.distanceKm} km - ~${
                                      p.durationMin ||
                                      Math.max(1, Math.round(p.distanceKm * 2))
                                    } phút lái xe`
                                  : 'Chưa có tọa độ chỗ ở';
                              const prevPlace =
                                idxInDay > 0 ? dayPlaces[idxInDay - 1] : null;
                              const prevLeg = prevPlace
                                ? getLegStats(prevPlace, p)
                                : null;
                              const isLastInDay = idxInDay === dayPlaces.length - 1;
                              const returnLeg =
                                isLastInDay && activeTrip?.baseHotel
                                  ? getLegStats(p, activeTrip.baseHotel)
                                  : null;
                              const tagMeta = getPlaceTagMeta(p.tag || 'Vui chơi');
                              const durLabel =
                                p.playDuration ||
                                calcDurationLabel(p.timeStart, p.timeEnd);

                              if (isEditing) {
                                return (
                                  <form
                                    key={p.id}
                                    onSubmit={(e) => saveEditPlace(e, p.id)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-3.5 rounded-xl bg-matte-850 border border-sport-cyan/60 space-y-3"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-extrabold text-sport-cyanBright">
                                        Chỉnh sửa: {p.name}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setEditingPlaceId(null)}
                                        className="text-gray-400 hover:text-white text-xs"
                                      >
                                        <i className="fa-solid fa-xmark" />
                                      </button>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Ngày đi
                                        </label>
                                        <select
                                          value={editPlaceDraft.day}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              day: e.target.value,
                                            }))
                                          }
                                          className="w-full px-2 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
                                        >
                                          {dayOptions.map((dOpt) => (
                                            <option key={dOpt} value={dOpt}>
                                              {dOpt}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Tag
                                        </label>
                                        <select
                                          value={editPlaceDraft.tag}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              tag: e.target.value,
                                            }))
                                          }
                                          className="w-full px-2 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
                                        >
                                          {PLACE_TAGS.map((tOpt) => (
                                            <option key={tOpt} value={tOpt}>
                                              {tOpt}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Giá tiền (VNĐ)
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          step={10000}
                                          value={editPlaceDraft.cost}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              cost: e.target.value,
                                            }))
                                          }
                                          className="w-full px-2 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-emerald-400 focus:outline-none"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Đánh giá (1-5)
                                        </label>
                                        <input
                                          type="number"
                                          min={1}
                                          max={5}
                                          step={0.1}
                                          value={editPlaceDraft.rating}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              rating: e.target.value,
                                            }))
                                          }
                                          className="w-full px-2 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-amber-400 focus:outline-none"
                                        />
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Giờ đến (24h)
                                        </label>
                                        <input
                                          type="text"
                                          maxLength={5}
                                          value={editPlaceDraft.timeStart}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              timeStart: e.target.value,
                                            }))
                                          }
                                          placeholder="08:30"
                                          className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono text-white focus:outline-none"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Giờ đi (24h)
                                        </label>
                                        <input
                                          type="text"
                                          maxLength={5}
                                          value={editPlaceDraft.timeEnd}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              timeEnd: e.target.value,
                                            }))
                                          }
                                          placeholder="11:00"
                                          className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono text-white focus:outline-none"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                          Thời gian chơi
                                        </label>
                                        <input
                                          type="text"
                                          value={editPlaceDraft.playDuration}
                                          onChange={(e) =>
                                            setEditPlaceDraft((d) => ({
                                              ...d,
                                              playDuration: e.target.value,
                                            }))
                                          }
                                          placeholder="VD: 2 giờ"
                                          className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-amber-300 focus:outline-none"
                                        />
                                      </div>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                        Link Google Maps cụ thể
                                      </label>
                                      <input
                                        type="url"
                                        value={editPlaceDraft.gmapsUrl}
                                        onChange={(e) =>
                                          setEditPlaceDraft((d) => ({
                                            ...d,
                                            gmapsUrl: e.target.value,
                                          }))
                                        }
                                        placeholder="https://www.google.com/maps/..."
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs text-emerald-400 focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] uppercase text-gray-400 mb-1">
                                        Ghi chú
                                      </label>
                                      <input
                                        type="text"
                                        value={editPlaceDraft.note}
                                        onChange={(e) =>
                                          setEditPlaceDraft((d) => ({
                                            ...d,
                                            note: e.target.value,
                                          }))
                                        }
                                        placeholder="Nhập ghi chú..."
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-xs text-white focus:outline-none"
                                      />
                                    </div>
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingPlaceId(null)}
                                        className="px-3 py-1.5 rounded-lg bg-matte-800 text-gray-300 text-xs font-semibold"
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="submit"
                                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-matte-950 text-xs font-extrabold"
                                      >
                                        Lưu
                                      </button>
                                    </div>
                                  </form>
                                );
                              }

                              return (
                                <div
                                  key={p.id}
                                  draggable
                                  onDragStart={() => setDraggedPlaceId(p.id)}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={() => handleDropPlace(p.id)}
                                  onDragEnd={() => setDraggedPlaceId(null)}
                                  onClick={() => {
                                    setActiveRouteDay(null);
                                    setActiveRoutePlaceId(p.id);
                                    setShowMobileMap(true);
                                  }}
                                  className={`p-3.5 rounded-xl bg-matte-850 border cursor-pointer transition-all space-y-2.5 ${
                                    draggedPlaceId === p.id ? 'opacity-50' : ''
                                  } ${
                                    isSelected
                                      ? 'border-sport-orange shadow-glow-orange'
                                      : isDayActive
                                      ? 'border-sport-orange/40'
                                      : 'border-white/10 hover:border-sport-cyan/50'
                                  }`}
                                >
                                  {/* Top Row: Order + Place Name + Action Icons */}
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <div
                                        className="flex items-center gap-1 shrink-0"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <span
                                          title="Kéo thả để sắp xếp thứ tự"
                                          className="cursor-grab active:cursor-grabbing text-gray-500 hover:text-sport-cyanBright px-0.5"
                                        >
                                          <i className="fa-solid fa-grip-vertical text-xs" />
                                        </span>
                                        <span
                                          className={`w-5 h-5 rounded-full font-mono text-[10px] font-extrabold flex items-center justify-center ${
                                            isDayActive
                                              ? 'bg-sport-orange text-white'
                                              : 'bg-sport-cyan/20 text-sport-cyanBright'
                                          }`}
                                        >
                                          {idxInDay + 1}
                                        </span>
                                      </div>
                                      <h4 className="text-sm font-extrabold text-white leading-snug break-words min-w-0">
                                        {p.name}
                                      </h4>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          movePlaceOrder(p.id, -1);
                                        }}
                                        title="Đưa lên trước"
                                        className={`text-gray-500 hover:text-white text-xs p-1 ${
                                          idxInDay === 0
                                            ? 'opacity-30 pointer-events-none'
                                            : ''
                                        }`}
                                      >
                                        <i className="fa-solid fa-chevron-up" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          movePlaceOrder(p.id, 1);
                                        }}
                                        title="Đưa xuống sau"
                                        className={`text-gray-500 hover:text-white text-xs p-1 ${
                                          idxInDay === dayPlaces.length - 1
                                            ? 'opacity-30 pointer-events-none'
                                            : ''
                                        }`}
                                      >
                                        <i className="fa-solid fa-chevron-down" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          startEditPlace(p);
                                        }}
                                        title="Chỉnh sửa giá, đánh giá, ghi chú"
                                        className="text-gray-400 hover:text-sport-cyanBright text-xs p-1"
                                      >
                                        <i className="fa-solid fa-pen-to-square" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeletePlace(p.id);
                                        }}
                                        title="Xóa địa điểm"
                                        className="text-gray-500 hover:text-red-400 text-xs p-1"
                                      >
                                        <i className="fa-solid fa-trash-can" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Badges Row: Rating + Tag + Time + Duration */}
                                  <div className="flex flex-wrap items-center gap-1.5 pl-0 sm:pl-7">
                                    <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-400 text-[11px] font-mono font-bold">
                                      <i className="fa-solid fa-star text-[10px]" />{' '}
                                      {Number(p.rating || 4.5).toFixed(1)}/5
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${tagMeta.cls}`}
                                    >
                                      <i
                                        className={`fa-solid ${tagMeta.icon} text-[9px]`}
                                      />
                                      {p.tag || 'Vui chơi'}
                                    </span>
                                    {(p.timeStart || p.timeEnd) && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono font-bold text-gray-200">
                                        <i className="fa-regular fa-clock text-sport-cyanBright text-[9px]" />
                                        {p.timeStart || '--:--'} -{' '}
                                        {p.timeEnd || '--:--'}
                                      </span>
                                    )}
                                    {durLabel && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-[10px] font-bold text-amber-300">
                                        <i className="fa-solid fa-hourglass-half text-[9px]" />
                                        Chơi: {durLabel}
                                      </span>
                                    )}
                                  </div>

                                  {/* Full-width Distance & Route Info */}
                                  <div className="space-y-1 pl-0 sm:pl-7">
                                    <p className="text-[11px] font-mono text-sport-cyanBright flex items-start gap-1.5 leading-relaxed">
                                      <i className="fa-solid fa-car text-sport-orange mt-0.5 shrink-0" />
                                      <span>{distText}</span>
                                    </p>
                                    {prevLeg && (
                                      <p className="text-[11px] font-mono text-amber-400 flex items-start gap-1.5 leading-relaxed">
                                        <i className="fa-solid fa-arrow-turn-down-right text-amber-400 mt-0.5 shrink-0" />
                                        <span>
                                          Từ Điểm {idxInDay} → Điểm{' '}
                                          {idxInDay + 1}: {prevLeg.distanceKm} km -
                                          ~{prevLeg.durationMin} phút lái xe
                                        </span>
                                      </p>
                                    )}
                                    {returnLeg && (
                                      <p className="text-[11px] font-mono text-rose-300 flex items-start gap-1.5 leading-relaxed">
                                        <i className="fa-solid fa-rotate-left text-rose-400 mt-0.5 shrink-0" />
                                        <span>
                                          Điểm {idxInDay + 1} → Quay về chỗ ở:{' '}
                                          {returnLeg.distanceKm} km - ~
                                          {returnLeg.durationMin} phút lái xe
                                        </span>
                                      </p>
                                    )}
                                  </div>

                                  {p.note && (
                                    <p className="text-xs text-gray-300 leading-relaxed pl-0 sm:pl-7">
                                      <i className="fa-regular fa-note-sticky text-gray-500 mr-1.5" />
                                      {p.note}
                                    </p>
                                  )}

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 pl-0 sm:pl-7">
                                    <span className="text-xs font-mono font-bold text-emerald-400">
                                      <i className="fa-solid fa-wallet mr-1" />
                                      {Number(p.cost || 0).toLocaleString(
                                        'vi-VN'
                                      )}{' '}
                                      VNĐ
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveRouteDay(null);
                                          setActiveRoutePlaceId(p.id);
                                          setFocusPlaceTrigger((c) => c + 1);
                                          setShowMobileMap(true);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-sport-orange/15 hover:bg-sport-orange text-sport-orange hover:text-white border border-sport-orange/35 text-[11px] font-bold transition-colors"
                                      >
                                        <i className="fa-solid fa-map-location-dot mr-1" />
                                        Xem vị trí
                                      </button>
                                      <a
                                        href={gmapsSearchUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold transition-colors"
                                      >
                                        <i className="fa-brands fa-google mr-1" />
                                        Đánh giá &amp; Ảnh
                                      </a>
                                      <a
                                        href={gmapsDirUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="px-2.5 py-1 rounded-lg bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/30 text-[11px] font-bold transition-colors"
                                      >
                                        <i className="fa-solid fa-diamond-turn-right mr-1" />
                                        Chỉ đường
                                      </a>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Total Cost Footer */}
                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">
                      Tổng chi phí toàn chuyến đi
                    </p>
                    <p className="text-[11px] font-mono text-gray-400 mt-0.5">
                      Lưu trú: {activeHotelCost.toLocaleString('vi-VN')} VNĐ • Điểm
                      chơi: {activePlacesCost.toLocaleString('vi-VN')} VNĐ
                      {activeExtraCost > 0
                        ? ` • Phụ thu: ${activeExtraCost.toLocaleString('vi-VN')} VNĐ`
                        : ''}
                    </p>
                  </div>
                  <p className="text-xl sm:text-2xl font-extrabold font-mono text-sport-cyanBright">
                    {activeTotalCost.toLocaleString('vi-VN')} VNĐ
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: INTERACTIVE MAP (Desktop: sticky right column; Mobile: hidden until user taps day route or Xem vị trí) */}
            <div
              className={
                showMobileMap
                  ? 'fixed inset-0 z-50 bg-matte-950/95 p-2 flex flex-col lg:static lg:inset-auto lg:z-auto lg:bg-transparent lg:p-0 lg:block lg:col-span-6 lg:sticky lg:top-24'
                  : 'hidden lg:block lg:col-span-6 lg:sticky lg:top-24'
              }
            >
              <div className="rounded-2xl border border-white/15 bg-matte-900 overflow-hidden shadow-2xl flex-1 flex flex-col">
                <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-matte-950/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 sm:gap-3 text-[11px] sm:text-xs">
                    <span className="flex items-center gap-1.5 text-gray-200 font-semibold">
                      <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-rose-500 inline-block ring-2 ring-rose-500/30" />
                      Chỗ ở
                    </span>
                    <span className="flex items-center gap-1.5 text-gray-200 font-semibold">
                      <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-sky-400 inline-block ring-2 ring-sky-400/30" />
                      Điểm chơi
                    </span>
                    <span className="hidden sm:flex items-center gap-1.5 text-gray-400">
                      <span className="w-4 h-0.5 bg-sport-orange inline-block" />
                      Tuyến đường
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setMapPickMode((prev) => !prev)}
                      className={
                        mapPickMode
                          ? 'px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg bg-sport-orange text-white text-[11px] sm:text-xs font-extrabold border border-sport-orange shadow-glow-orange transition-colors'
                          : 'px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg bg-sport-orange/20 hover:bg-sport-orange text-sport-orange hover:text-white text-[11px] sm:text-xs font-bold border border-sport-orange/40 transition-colors'
                      }
                    >
                      <i
                        className={`fa-solid ${
                          mapPickMode ? 'fa-xmark' : 'fa-map-pin'
                        } mr-1`}
                      />
                      {mapPickMode ? 'Đang chọn' : 'Chọn trên Map'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRoutePlaceId(null);
                        setActiveRouteDay(null);
                        setFitTrigger((c) => c + 1);
                      }}
                      className="px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg bg-matte-800 hover:bg-matte-700 text-[11px] sm:text-xs font-bold text-gray-200 border border-white/10 transition-colors"
                    >
                      <i className="fa-solid fa-expand mr-1" />
                      Toàn bộ
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapIsDark((prev) => !prev)}
                      className="px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg bg-matte-800 hover:bg-matte-700 text-[11px] sm:text-xs font-bold text-sport-cyanBright border border-sport-cyan/30 transition-colors"
                    >
                      <i className="fa-solid fa-map mr-1" />
                      {mapIsDark ? 'Nền sáng' : 'Nền tối'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMobileMap(false)}
                      className="lg:hidden px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white text-[11px] font-extrabold border border-rose-500/40 transition-colors"
                    >
                      <i className="fa-solid fa-xmark mr-1" />
                      Đóng
                    </button>
                  </div>
                </div>

                {mapPickMode && (
                  <div className="px-4 py-2 bg-sport-orange/15 border-b border-sport-orange/30 text-xs text-orange-200 flex items-center justify-between gap-2">
                    <span>
                      <i className="fa-solid fa-crosshairs mr-1.5 text-sport-orange" />
                      Chế độ chọn điểm:{' '}
                      <strong>Click vào bất kỳ vị trí nào trên bản đồ</strong> để
                      ghim và thêm vào kế hoạch.
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapPickMode(false)}
                      className="text-[11px] font-bold text-sport-orange hover:underline shrink-0"
                    >
                      Hủy
                    </button>
                  </div>
                )}

                <div className="relative flex-1">
                  <TravelMap
                    trip={activeTrip}
                    mapIsDark={mapIsDark}
                    mapPickMode={mapPickMode}
                    activeRoutePlaceId={activeRoutePlaceId}
                    activeRouteDay={activeRouteDay}
                    previewSearchItem={previewSearchItem}
                    fitTrigger={fitTrigger}
                    focusHotelTrigger={focusHotelTrigger}
                    focusPlaceTrigger={focusPlaceTrigger}
                    mobileOpen={showMobileMap}
                    onSelectPlaceMarker={(placeId) => {
                      setActiveRouteDay(null);
                      setActiveRoutePlaceId(placeId);
                    }}
                    onSelectPreviewSearch={handleSelectPreviewSearch}
                    onPickPointFromMap={handlePickPointFromMap}
                    onLegStatsResolved={handleLegStatsResolved}
                  />

                  {selectedPlace &&
                    (() => {
                      const tagMeta = getPlaceTagMeta(
                        selectedPlace.tag || 'Vui chơi'
                      );
                      const durLabel =
                        selectedPlace.playDuration ||
                        calcDurationLabel(
                          selectedPlace.timeStart,
                          selectedPlace.timeEnd
                        );
                      const autoGmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${selectedPlace.name} ${selectedPlace.lat ?? ''},${selectedPlace.lon ?? ''}`
                      )}`;
                      const gmapsSearchUrl =
                        sanitizeHttpUrl(selectedPlace.gmapsUrl) || autoGmapsUrl;
                      const gmapsDirUrl =
                        hasValidCoords(activeTrip?.baseHotel) &&
                        hasValidCoords(selectedPlace)
                          ? `https://www.google.com/maps/dir/?api=1&origin=${activeTrip.baseHotel.lat},${activeTrip.baseHotel.lon}&destination=${selectedPlace.lat},${selectedPlace.lon}`
                          : gmapsSearchUrl;

                      return (
                        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[340px] z-[500] rounded-xl border border-sport-orange/50 bg-matte-950/95 backdrop-blur-md p-3 shadow-2xl space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="px-2 py-0.5 rounded-md bg-sport-orange/20 border border-sport-orange/40 text-[10px] font-extrabold text-sport-orange">
                                {selectedPlace.day || 'Ngày 1'}
                                {selectedPlaceOrder > 0
                                  ? ` • #${selectedPlaceOrder}`
                                  : ''}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${tagMeta.cls}`}
                              >
                                <i className={`${tagMeta.icon} mr-1`} />
                                {selectedPlace.tag || 'Vui chơi'}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-amber-400">
                                ★{' '}
                                {Number(selectedPlace.rating || 4.5).toFixed(1)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRoutePlaceId(null);
                                setFitTrigger((c) => c + 1);
                              }}
                              title="Đóng và hiện tất cả địa điểm"
                              className="w-6 h-6 rounded-lg bg-white/5 hover:bg-rose-500/20 text-gray-400 hover:text-rose-300 flex items-center justify-center shrink-0 transition-colors"
                            >
                              <i className="fa-solid fa-xmark text-xs" />
                            </button>
                          </div>

                          <div>
                            <h4 className="text-sm font-extrabold text-white leading-snug line-clamp-1">
                              {selectedPlace.name}
                            </h4>
                            {!hasValidCoords(selectedPlace) && (
                              <p className="text-[10px] text-amber-300 mt-0.5">
                                <i className="fa-solid fa-triangle-exclamation mr-1" />
                                Địa điểm này chưa có tọa độ trên bản đồ
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                            {(selectedPlace.timeStart ||
                              selectedPlace.timeEnd ||
                              durLabel) && (
                              <span className="text-gray-200 font-semibold">
                                <i className="fa-regular fa-clock text-sport-cyanBright mr-1" />
                                {selectedPlace.timeStart || '--:--'} -{' '}
                                {selectedPlace.timeEnd || '--:--'}
                                {durLabel ? ` (${durLabel})` : ''}
                              </span>
                            )}
                            {selectedPlace.distanceKm !== undefined &&
                              selectedPlace.distanceKm !== null && (
                                <span className="text-sport-cyanBright font-mono">
                                  <i className="fa-solid fa-car text-sport-orange mr-1" />
                                  {selectedPlace.distanceKm} km (~
                                  {selectedPlace.durationMin ||
                                    Math.max(
                                      1,
                                      Math.round(selectedPlace.distanceKm * 2)
                                    )}{' '}
                                  phút)
                                </span>
                              )}
                            <span className="font-mono font-bold text-emerald-400">
                              <i className="fa-solid fa-wallet mr-1" />
                              {Number(selectedPlace.cost || 0).toLocaleString(
                                'vi-VN'
                              )}{' '}
                              VNĐ
                            </span>
                          </div>

                          {selectedPlace.note && (
                            <p className="text-[11px] text-gray-300 leading-relaxed line-clamp-2 border-t border-white/10 pt-1.5">
                              <i className="fa-regular fa-note-sticky text-gray-500 mr-1" />
                              {selectedPlace.note}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-white/10">
                            <div className="flex items-center gap-1.5">
                              <a
                                href={gmapsSearchUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 rounded-md bg-white/5 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold transition-colors"
                              >
                                <i className="fa-brands fa-google mr-1" />
                                Đánh giá &amp; Ảnh
                              </a>
                              <a
                                href={gmapsDirUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 rounded-md bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/30 text-[10px] font-bold transition-colors"
                              >
                                <i className="fa-solid fa-diamond-turn-right mr-1" />
                                Chỉ đường
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRoutePlaceId(null);
                                setFitTrigger((c) => c + 1);
                              }}
                              className="px-2 py-1 rounded-md bg-matte-800 hover:bg-matte-700 text-gray-200 border border-white/10 text-[10px] font-bold transition-colors"
                            >
                              <i className="fa-solid fa-expand mr-1" />
                              Hiện tất cả
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {detailTrip && (
        <TripDetailModal
          trip={detailTrip}
          onClose={() => setDetailTripId(null)}
          onUpdateTrip={onUpdateTrip}
          onDeleteTrip={async (id) => {
            const deleted = await onDeleteTrip(id);
            if (deleted !== false) setDetailTripId(null);
          }}
        />
      )}

      {showAddTripModal && (
        <AddTripModal
          onClose={() => setShowAddTripModal(false)}
          onCreateTrip={async (newTrip) => {
            await onCreateTrip(newTrip);
            setActiveTripId(newTrip.id);
            setShowAddTripModal(false);
          }}
        />
      )}

      {showBudgetModal && activeTrip && (
        <TravelBudgetModal
          trip={activeTrip}
          onClose={() => setShowBudgetModal(false)}
          onUpdateTrip={onUpdateTrip}
        />
      )}

      {showSpotsModal && activeTrip && (
        <TravelSpotsModal
          trip={activeTrip}
          mapIsDark={mapIsDark}
          onToggleMapTheme={() => setMapIsDark((prev) => !prev)}
          onClose={() => setShowSpotsModal(false)}
          onUpdateTrip={onUpdateTrip}
          onAddPoolSpotToItinerary={handleAddPoolSpotToItinerary}
        />
      )}
    </section>
  );
}
