import type { DayPlan, Trip, TripPlace } from './types';

export const PLACE_TAGS = [
  'Vui chơi',
  'Ăn uống',
  'Check-in',
  'Mua sắm',
  'Nghỉ dưỡng',
  'Di chuyển',
] as const;

export const DAY_OPTIONS = ['Ngày 1', 'Ngày 2', 'Ngày 3', 'Ngày 4', 'Ngày 5'] as const;

export function getDayOptions(trip?: Trip | null): string[] {
  let maxDay = 0;
  const extras = new Set<string>();
  const inspect = (dayStr?: string) => {
    const trimmed = (dayStr || '').trim();
    if (!trimmed) return;
    const m = trimmed.match(/^Ngày\s+(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxDay && n <= 30) {
        maxDay = n;
      }
    } else {
      extras.add(trimmed);
    }
  };
  (trip?.places || []).forEach((p) => inspect(p.day));
  (trip?.dayPlans || []).forEach((d) => inspect(d.day));
  const totalDays = Math.min(30, maxDay + 1);
  const days = Array.from({ length: totalDays }, (_, i) => `Ngày ${i + 1}`);
  extras.forEach((d) => days.push(d));
  return days;
}

export function getPlaceTagMeta(tag?: string): { icon: string; cls: string } {
  const map: Record<string, { icon: string; cls: string }> = {
    'Ăn uống': {
      icon: 'fa-utensils',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    },
    'Vui chơi': {
      icon: 'fa-gamepad',
      cls: 'bg-sport-cyan/15 text-sport-cyanBright border-sport-cyan/30',
    },
    'Check-in': {
      icon: 'fa-camera',
      cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    },
    'Mua sắm': {
      icon: 'fa-bag-shopping',
      cls: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    },
    'Nghỉ dưỡng': {
      icon: 'fa-spa',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    'Di chuyển': {
      icon: 'fa-train',
      cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
    },
  };
  return map[tag || 'Vui chơi'] || map['Vui chơi'];
}

export function calcDurationLabel(timeStart?: string, timeEnd?: string): string {
  const m1 = String(timeStart || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  const m2 = String(timeEnd || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  if (!m1 || !m2) return '';
  const mins1 = parseInt(m1[1], 10) * 60 + parseInt(m1[2], 10);
  let mins2 = parseInt(m2[1], 10) * 60 + parseInt(m2[2], 10);
  if (mins2 < mins1) mins2 += 24 * 60;
  const diff = mins2 - mins1;
  if (diff <= 0) return '';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h > 0 && m > 0) return `${h} giờ ${m} phút`;
  if (h > 0) return `${h} giờ`;
  return `${m} phút`;
}

export function hasValidCoords(
  point?: { lat?: number | null; lon?: number | null } | null
): point is { lat: number; lon: number } {
  return (
    point != null &&
    typeof point.lat === 'number' &&
    typeof point.lon === 'number' &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lon)
  );
}

export function getTripHotelCost(trip: Trip | null): number {
  if (!trip) return 0;
  if (Array.isArray(trip.hotelRooms) && trip.hotelRooms.length > 0) {
    return trip.hotelRooms.reduce((sum, r) => {
      const qty = Math.max(1, Number(r.quantity) || 1);
      const nights = Math.max(1, Number(r.nights) || 1);
      const price = Math.max(0, Number(r.pricePerRoom) || 0);
      return sum + qty * nights * price;
    }, 0);
  }
  return trip.baseHotel ? Number(trip.baseHotel.cost) || 0 : 0;
}

export function inferMealSlot(place: TripPlace): 'Sáng' | 'Trưa' | 'Tối' | 'Khác' {
  if (
    place.mealType &&
    (place.mealType === 'Sáng' ||
      place.mealType === 'Trưa' ||
      place.mealType === 'Tối' ||
      place.mealType === 'Khác')
  ) {
    return place.mealType;
  }
  const timeStr = (place.timeStart || '').trim();
  const match = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    const mins = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
    if (mins < 10 * 60 + 30) return 'Sáng';
    if (mins < 15 * 60) return 'Trưa';
    return 'Tối';
  }
  return 'Trưa';
}

export function calculatePlannedTotals(trip: Trip | null) {
  if (!trip) {
    return {
      peopleCount: 1,
      hotelCost: 0,
      playPlaces: [] as TripPlace[],
      playCost: 0,
      foodPlaces: [] as TripPlace[],
      foodCost: 0,
      extraCosts: [],
      extraTotal: 0,
      grandTotal: 0,
    };
  }
  const peopleCount = Math.max(1, parseInt(String(trip.peopleCount || 1), 10) || 1);
  const hotelCost = getTripHotelCost(trip);
  const places = Array.isArray(trip.places) ? trip.places : [];
  const playPlaces = places.filter((p) => (p.tag || 'Vui chơi') !== 'Ăn uống');
  const foodPlaces = places.filter((p) => (p.tag || 'Vui chơi') === 'Ăn uống');

  const playCost = playPlaces.reduce((s, p) => s + (Number(p.cost) || 0), 0);
  const foodCost = foodPlaces.reduce((s, p) => s + (Number(p.cost) || 0), 0);

  const extraCosts = Array.isArray(trip.extraCosts) ? trip.extraCosts : [];
  let extraTotal = 0;
  extraCosts.forEach((c) => {
    const amt = Number(c.amount) || 0;
    extraTotal += c.mode === 'per_person' ? amt * peopleCount : amt;
  });

  const grandTotal = hotelCost + playCost + foodCost + extraTotal;
  return {
    peopleCount,
    hotelCost,
    playPlaces,
    playCost,
    foodPlaces,
    foodCost,
    extraCosts,
    extraTotal,
    grandTotal,
  };
}

export function buildPlannedSnapshotItems(trip: Trip) {
  const totals = calculatePlannedTotals(trip);
  const items: Array<{
    sourceKey: string;
    name: string;
    category: string;
    plannedAmount: number;
  }> = [];

  (trip.hotelRooms || []).forEach((r) => {
    const qty = Math.max(1, Number(r.quantity) || 1);
    const nights = Math.max(1, Number(r.nights) || 1);
    const price = Math.max(0, Number(r.pricePerRoom) || 0);
    items.push({
      sourceKey: `room:${r.id}`,
      name: `Lưu trú: ${r.name} (${qty}p × ${nights}đ)`,
      category: 'Lưu trú',
      plannedAmount: qty * nights * price,
    });
  });

  totals.playPlaces.forEach((p) => {
    items.push({
      sourceKey: `place:${p.id}`,
      name: p.name,
      category: `Đi chơi • ${p.day || 'Ngày 1'} (${p.tag || 'Vui chơi'})`,
      plannedAmount: Number(p.cost) || 0,
    });
  });

  totals.foodPlaces.forEach((p) => {
    const slot = inferMealSlot(p);
    items.push({
      sourceKey: `place:${p.id}`,
      name: p.name,
      category: `Ăn uống • ${p.day || 'Ngày 1'} (Bữa ${slot})`,
      plannedAmount: Number(p.cost) || 0,
    });
  });

  totals.extraCosts.forEach((c) => {
    const amt = Number(c.amount) || 0;
    const total = c.mode === 'per_person' ? amt * totals.peopleCount : amt;
    items.push({
      sourceKey: `extra:${c.id}`,
      name: c.name,
      category: 'Chi phí khác',
      plannedAmount: total,
    });
  });

  return items;
}

export function getTripDayPlans(trip: Trip): DayPlan[] {
  if (Array.isArray(trip.dayPlans) && trip.dayPlans.length > 0) {
    return trip.dayPlans;
  }
  const dayMap: Record<string, string> = {};
  (trip.itinerary || []).forEach((line, idx) => {
    const match = line.match(/^(Ngày\s+\d+)\s*:\s*(.*)$/i);
    const dayTitle = match ? match[1] : `Ngày ${idx + 1}`;
    const content = match ? match[2] : line;
    dayMap[dayTitle] = content;
  });
  (trip.places || []).forEach((p) => {
    const d = p.day || 'Ngày 1';
    const tagLabel = p.tag ? `[${p.tag}] ` : '';
    const placeLine = `• ${tagLabel}${p.name} (${Number(p.cost || 0).toLocaleString(
      'vi-VN'
    )} VNĐ)${p.note ? ' — ' + p.note : ''}`;
    dayMap[d] = dayMap[d] ? `${dayMap[d]}\n${placeLine}` : placeLine;
  });
  const keys = Object.keys(dayMap).sort((a, b) =>
    a.localeCompare(b, 'vi', { numeric: true })
  );
  if (keys.length === 0) {
    return [{ day: 'Ngày 1', content: 'Chưa có kế hoạch chi tiết.' }];
  }
  return keys.map((k) => ({ day: k, content: dayMap[k] }));
}
