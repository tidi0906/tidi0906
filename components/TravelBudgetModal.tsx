'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActualExpense, ExtraCost, HotelRoom, Trip } from '@/lib/types';
import {
  buildPlannedSnapshotItems,
  calculatePlannedTotals,
  inferMealSlot,
} from '@/lib/travel-helpers';
import { useDialogA11y } from '@/lib/use-dialog-a11y';

interface TravelBudgetModalProps {
  trip: Trip;
  onClose: () => void;
  onUpdateTrip: (updated: Trip) => void;
}

let budgetIdSeq = 0;
function nextBudgetId(prefix: string): string {
  budgetIdSeq += 1;
  return `${prefix}-${Date.now()}-${budgetIdSeq}`;
}

export default function TravelBudgetModal({
  trip: propTrip,
  onClose,
  onUpdateTrip,
}: TravelBudgetModalProps) {
  const [trip, setTrip] = useState<Trip>(propTrip);
  const pendingTripRef = useRef<Trip | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onUpdateTripRef = useRef(onUpdateTrip);

  useEffect(() => {
    onUpdateTripRef.current = onUpdateTrip;
  }, [onUpdateTrip]);

  useEffect(() => {
    if (!pendingTripRef.current) {
      setTrip(propTrip);
    }
  }, [propTrip]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (pendingTripRef.current) {
        onUpdateTripRef.current(pendingTripRef.current);
        pendingTripRef.current = null;
      }
    };
  }, []);

  function commitTripImmediate(nextTrip: Trip) {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingTripRef.current = null;
    setTrip(nextTrip);
    onUpdateTrip(nextTrip);
  }

  function scheduleTripUpdate(nextTrip: Trip) {
    setTrip(nextTrip);
    pendingTripRef.current = nextTrip;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      const pending = pendingTripRef.current;
      pendingTripRef.current = null;
      debounceTimerRef.current = null;
      if (pending) {
        onUpdateTripRef.current(pending);
      }
    }, 450);
  }

  const [activeTab, setActiveTab] = useState<'planned' | 'actual'>('planned');
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});
  const dialogProps = useDialogA11y();

  function setRawInputValue(key: string, val: string) {
    setRawInputs((prev) => ({ ...prev, [key]: val }));
  }

  function clearRawInputValue(key: string) {
    setRawInputs((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  // Add room form state
  const [roomName, setRoomName] = useState('');
  const [roomQty, setRoomQty] = useState('1');
  const [roomNights, setRoomNights] = useState('1');
  const [roomPrice, setRoomPrice] = useState('');

  // Add extra cost form state
  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extraMode, setExtraMode] = useState<'group' | 'per_person'>('group');

  // Add custom actual expense form state
  const [actName, setActName] = useState('');
  const [actCategory, setActCategory] = useState('Đi chơi');
  const [actAmount, setActAmount] = useState('');
  const [actPayer, setActPayer] = useState('');
  const [actNote, setActNote] = useState('');

  const totals = useMemo(() => calculatePlannedTotals(trip), [trip]);
  const hotelRooms = useMemo(() => trip.hotelRooms || [], [trip.hotelRooms]);
  const actuals = useMemo(() => trip.actualExpenses || [], [trip.actualExpenses]);

  function syncHotelRooms(nextRooms: HotelRoom[], immediate = true) {
    const nextHotelCost = nextRooms.reduce((sum, r) => {
      const qty = Math.max(1, Number(r.quantity) || 1);
      const nights = Math.max(1, Number(r.nights) || 1);
      const price = Math.max(0, Number(r.pricePerRoom) || 0);
      return sum + qty * nights * price;
    }, 0);

    const nextTrip: Trip = {
      ...trip,
      hotelRooms: nextRooms,
      baseHotel: trip.baseHotel
        ? { ...trip.baseHotel, cost: nextHotelCost }
        : trip.baseHotel,
    };
    if (immediate) {
      commitTripImmediate(nextTrip);
    } else {
      scheduleTripUpdate(nextTrip);
    }
  }

  function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!roomName.trim()) return;
    const nextRoom: HotelRoom = {
      id: nextBudgetId('rm'),
      name: roomName.trim(),
      quantity: Math.max(1, parseInt(roomQty, 10) || 1),
      nights: Math.max(1, parseInt(roomNights, 10) || 1),
      pricePerRoom: Math.max(0, Number(roomPrice) || 0),
    };
    syncHotelRooms([...hotelRooms, nextRoom]);
    setRoomName('');
    setRoomQty('1');
    setRoomNights('1');
    setRoomPrice('');
  }

  function handleUpdateRoom(
    roomId: string,
    field: keyof HotelRoom,
    rawVal: string
  ) {
    const nextRooms = hotelRooms.map((r) => {
      if (r.id !== roomId) return r;
      if (field === 'name') {
        return { ...r, name: rawVal };
      }
      if (field === 'quantity') {
        return { ...r, quantity: Math.max(1, parseInt(rawVal, 10) || 1) };
      }
      if (field === 'nights') {
        return { ...r, nights: Math.max(1, parseInt(rawVal, 10) || 1) };
      }
      if (field === 'pricePerRoom') {
        return { ...r, pricePerRoom: Math.max(0, Number(rawVal) || 0) };
      }
      return r;
    });
    syncHotelRooms(nextRooms, false);
  }

  function handleDeleteRoom(roomId: string) {
    syncHotelRooms(hotelRooms.filter((r) => r.id !== roomId));
  }

  function handleUpdateMealType(placeId: string, mealType: string) {
    const nextPlaces = (trip.places || []).map((p) =>
      p.id === placeId ? { ...p, mealType } : p
    );
    commitTripImmediate({ ...trip, places: nextPlaces });
  }

  function handleAddExtraCost(e: React.FormEvent) {
    e.preventDefault();
    const amt = Math.max(0, Number(extraAmount) || 0);
    if (!extraName.trim() || amt <= 0) return;
    const nextExtra: ExtraCost = {
      id: nextBudgetId('ec'),
      name: extraName.trim(),
      amount: amt,
      mode: extraMode,
    };
    commitTripImmediate({
      ...trip,
      extraCosts: [...(trip.extraCosts || []), nextExtra],
    });
    setExtraName('');
    setExtraAmount('');
  }

  function handleDeleteExtraCost(costId: string) {
    commitTripImmediate({
      ...trip,
      extraCosts: (trip.extraCosts || []).filter((c) => c.id !== costId),
    });
  }

  function syncActualFromPlanned() {
    const plannedItems = buildPlannedSnapshotItems(trip);
    const matchedKeys = new Set(plannedItems.map((pi) => pi.sourceKey));
    const existingByKey: Record<string, ActualExpense> = {};
    actuals.forEach((a) => {
      if (a.sourceKey) existingByKey[a.sourceKey] = a;
    });
    const customItems = actuals.filter((a) => !a.sourceKey);
    // Preserve orphan rows (planned item removed/renamed) that already have user actuals/payers/notes
    const orphanItems: ActualExpense[] = actuals
      .filter(
        (a) =>
          Boolean(a.sourceKey) &&
          !matchedKeys.has(a.sourceKey as string) &&
          ((Number(a.actualAmount) || 0) > 0 ||
            (Array.isArray(a.payers) && a.payers.length > 0) ||
            Boolean(a.note?.trim()))
      )
      .map((a) => ({
        ...a,
        sourceKey: null,
        plannedAmount: 0,
      }));
    const synced: ActualExpense[] = plannedItems.map((pi, idx) => {
      const prev = existingByKey[pi.sourceKey];
      if (prev) {
        return {
          ...prev,
          name: pi.name,
          category: pi.category,
          plannedAmount: pi.plannedAmount,
        };
      }
      return {
        id: nextBudgetId(`act-${idx}`),
        sourceKey: pi.sourceKey,
        name: pi.name,
        category: pi.category,
        plannedAmount: pi.plannedAmount,
        actualAmount: pi.plannedAmount,
        note: '',
        payers: [],
      };
    });
    commitTripImmediate({
      ...trip,
      actualExpenses: [...synced, ...orphanItems, ...customItems],
    });
  }

  function switchTab(tab: 'planned' | 'actual') {
    setActiveTab(tab);
    if (tab === 'actual' && !Array.isArray(trip.actualExpenses)) {
      syncActualFromPlanned();
    }
  }

  function updateActualField(
    expenseId: string,
    field: 'actualAmount' | 'note',
    val: string
  ) {
    const next = actuals.map((a) => {
      if (a.id !== expenseId) return a;
      if (field === 'actualAmount') {
        return { ...a, actualAmount: Math.max(0, Number(val) || 0) };
      }
      return { ...a, note: val };
    });
    scheduleTripUpdate({ ...trip, actualExpenses: next });
  }

  function deleteActualExpense(expenseId: string) {
    commitTripImmediate({
      ...trip,
      actualExpenses: actuals.filter((a) => a.id !== expenseId),
    });
  }

  function addPayerToActual(expenseId: string) {
    const next = actuals.map((a) => {
      if (a.id !== expenseId) return a;
      const payers = a.payers || [];
      const paidSoFar = payers.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const remaining = Math.max(0, (Number(a.actualAmount) || 0) - paidSoFar);
      return {
        ...a,
        payers: [
          ...payers,
          {
            id: nextBudgetId('pay'),
            name: `Người ${payers.length + 1}`,
            amount: remaining,
            note: '',
          },
        ],
      };
    });
    commitTripImmediate({ ...trip, actualExpenses: next });
  }

  function updateActualPayer(
    expenseId: string,
    payerId: string,
    field: 'name' | 'amount' | 'note',
    val: string
  ) {
    const next = actuals.map((a) => {
      if (a.id !== expenseId) return a;
      return {
        ...a,
        payers: (a.payers || []).map((p) => {
          if (p.id !== payerId) return p;
          if (field === 'name') return { ...p, name: val };
          if (field === 'amount') {
            return { ...p, amount: Math.max(0, Number(val) || 0) };
          }
          return { ...p, note: val };
        }),
      };
    });
    scheduleTripUpdate({ ...trip, actualExpenses: next });
  }

  function deleteActualPayer(expenseId: string, payerId: string) {
    const next = actuals.map((a) =>
      a.id !== expenseId
        ? a
        : { ...a, payers: (a.payers || []).filter((p) => p.id !== payerId) }
    );
    commitTripImmediate({ ...trip, actualExpenses: next });
  }

  function handleAddCustomActual(e: React.FormEvent) {
    e.preventDefault();
    if (!actName.trim()) return;
    const amt = Math.max(0, Number(actAmount) || 0);
    const nextItem: ActualExpense = {
      id: nextBudgetId('act'),
      sourceKey: null,
      name: actName.trim(),
      category: actCategory,
      plannedAmount: 0,
      actualAmount: amt,
      note: actNote.trim(),
      payers: actPayer.trim()
        ? [
            {
              id: nextBudgetId('pay'),
              name: actPayer.trim(),
              amount: amt,
              note: '',
            },
          ]
        : [],
    };
    commitTripImmediate({ ...trip, actualExpenses: [...actuals, nextItem] });
    setActName('');
    setActAmount('');
    setActPayer('');
    setActNote('');
  }

  // Group food places by day
  const { foodDayGroups, sortedFoodDays } = useMemo(() => {
    const groups: Record<string, typeof totals.foodPlaces> = {};
    totals.foodPlaces.forEach((p) => {
      const d = p.day || 'Ngày 1';
      if (!groups[d]) groups[d] = [];
      groups[d].push(p);
    });
    const days = Object.keys(groups).sort((a, b) =>
      a.localeCompare(b, 'vi', { numeric: true })
    );
    return { foodDayGroups: groups, sortedFoodDays: days };
  }, [totals.foodPlaces]);
  const mealOrder: Record<string, number> = {
    Sáng: 1,
    Trưa: 2,
    Tối: 3,
    Khác: 4,
  };

  // Actual KPIs
  const { actualSum, diff, actualPerPerson, byPayer } = useMemo(() => {
    const sum = actuals.reduce((s, a) => s + (Number(a.actualAmount) || 0), 0);
    const payerMap: Record<string, number> = {};
    actuals.forEach((a) => {
      (a.payers || []).forEach((p) => {
        const pName = (p.name || 'Chưa rõ').trim() || 'Chưa rõ';
        payerMap[pName] = (payerMap[pName] || 0) + (Number(p.amount) || 0);
      });
    });
    return {
      actualSum: sum,
      diff: sum - totals.grandTotal,
      actualPerPerson: Math.round(sum / totals.peopleCount),
      byPayer: payerMap,
    };
  }, [actuals, totals.grandTotal, totals.peopleCount]);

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
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sport-orange/20 text-sport-orange flex items-center justify-center">
              <i className="fa-solid fa-calculator" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Quản Lý Chi Phí Chuyến Đi
              </h2>
              <p className="text-xs text-gray-400">
                {trip.title || 'Chuyến đi'}
                {trip.date ? ` • ${trip.date}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-matte-850 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => switchTab('planned')}
                className={
                  activeTab === 'planned'
                    ? 'px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all bg-sport-orange text-white shadow-glow-orange'
                    : 'px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all text-gray-400 hover:text-white'
                }
              >
                <i className="fa-solid fa-clipboard-list mr-1.5" />
                Chi phí dự kiến
              </button>
              <button
                type="button"
                onClick={() => switchTab('actual')}
                className={
                  activeTab === 'actual'
                    ? 'px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all bg-sport-orange text-white shadow-glow-orange'
                    : 'px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all text-gray-400 hover:text-white'
                }
              >
                <i className="fa-solid fa-money-check-dollar mr-1.5" />
                Chi phí thực tế
              </button>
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

        {/* TAB 1: PLANNED */}
        {activeTab === 'planned' ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-xl bg-matte-850 border border-sport-orange/40">
                <label
                  htmlFor="budget-people-count"
                  className="block text-[11px] font-bold uppercase tracking-wider text-sport-orange mb-1.5"
                >
                  <i className="fa-solid fa-users mr-1" />
                  Số lượng người đi
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="budget-people-count"
                    type="number"
                    min={1}
                    max={100}
                    value={rawInputs['people'] ?? String(totals.peopleCount)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRawInputValue('people', val);
                      const parsed = parseInt(val, 10);
                      if (Number.isFinite(parsed) && parsed >= 1) {
                        scheduleTripUpdate({
                          ...trip,
                          peopleCount: Math.min(100, parsed),
                        });
                      }
                    }}
                    onBlur={() => clearRawInputValue('people')}
                    className="w-24 px-3 py-1.5 rounded-lg bg-matte-900 border border-white/15 text-base font-mono font-extrabold text-white focus:outline-none focus:border-sport-orange"
                  />
                  <span className="text-xs text-gray-400 font-semibold">người</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-matte-850 border border-sport-cyan/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Tổng dự kiến cả đoàn
                </p>
                <p className="text-xl font-extrabold font-mono text-sport-cyanBright mt-1.5">
                  {totals.grandTotal.toLocaleString('vi-VN')} VNĐ
                </p>
              </div>

              <div className="p-4 rounded-xl bg-matte-850 border border-emerald-500/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Bình quân / 1 người
                </p>
                <p className="text-xl font-extrabold font-mono text-emerald-400 mt-1.5">
                  {Math.round(totals.grandTotal / totals.peopleCount).toLocaleString(
                    'vi-VN'
                  )}{' '}
                  VNĐ
                </p>
              </div>
            </div>

            {/* 1. Hotel Rooms */}
            <div className="rounded-2xl bg-matte-850 border border-rose-500/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-300 flex items-center gap-2">
                  <i className="fa-solid fa-hotel" />
                  <span>1. Lưu Trú — Các Hạng Phòng</span>
                </h3>
                <span className="text-xs font-mono font-extrabold text-rose-300">
                  {totals.hotelCost.toLocaleString('vi-VN')} VNĐ
                </span>
              </div>

              <div className="space-y-2">
                {hotelRooms.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-1">
                    Chưa có hạng phòng nào. Thêm hạng phòng ở bên dưới.
                  </p>
                ) : (
                  hotelRooms.map((r) => {
                    const qty = Math.max(1, Number(r.quantity) || 1);
                    const nights = Math.max(1, Number(r.nights) || 1);
                    const price = Math.max(0, Number(r.pricePerRoom) || 0);
                    const lineTotal = qty * nights * price;
                    return (
                      <div
                        key={r.id}
                        className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 p-2.5 rounded-xl bg-matte-900 border border-white/10"
                      >
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) =>
                            handleUpdateRoom(r.id, 'name', e.target.value)
                          }
                          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-matte-850 border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-rose-400"
                        />
                        <div className="sm:col-span-2 flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={rawInputs[`room-${r.id}-qty`] ?? String(qty)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRawInputValue(`room-${r.id}-qty`, val);
                              if (val.trim() !== '') {
                                handleUpdateRoom(r.id, 'quantity', val);
                              }
                            }}
                            onBlur={() => clearRawInputValue(`room-${r.id}-qty`)}
                            className="w-full px-2 py-1.5 rounded-lg bg-matte-850 border border-white/10 text-xs font-mono font-bold text-white focus:outline-none"
                          />
                          <span className="text-[10px] text-gray-400 shrink-0">
                            phòng
                          </span>
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={rawInputs[`room-${r.id}-nights`] ?? String(nights)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRawInputValue(`room-${r.id}-nights`, val);
                              if (val.trim() !== '') {
                                handleUpdateRoom(r.id, 'nights', val);
                              }
                            }}
                            onBlur={() => clearRawInputValue(`room-${r.id}-nights`)}
                            className="w-full px-2 py-1.5 rounded-lg bg-matte-850 border border-white/10 text-xs font-mono font-bold text-white focus:outline-none"
                          />
                          <span className="text-[10px] text-gray-400 shrink-0">
                            đêm
                          </span>
                        </div>
                        <input
                          type="number"
                          min={0}
                          step={50000}
                          value={rawInputs[`room-${r.id}-price`] ?? String(price)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRawInputValue(`room-${r.id}-price`, val);
                            if (val.trim() !== '') {
                              handleUpdateRoom(r.id, 'pricePerRoom', val);
                            }
                          }}
                          onBlur={() => clearRawInputValue(`room-${r.id}-price`)}
                          title="Đơn giá / phòng / đêm"
                          className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-matte-850 border border-white/10 text-xs font-mono font-bold text-rose-300 focus:outline-none"
                        />
                        <div className="sm:col-span-2 flex items-center justify-end gap-2">
                          <span className="text-xs font-mono font-extrabold text-emerald-400">
                            {lineTotal.toLocaleString('vi-VN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(r.id)}
                            title="Xóa hạng phòng"
                            className="text-gray-500 hover:text-red-400 text-xs px-1"
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleAddRoom}
                className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Tên hạng phòng (VD: Deluxe Double, Twin...)"
                  className="sm:col-span-4 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-rose-400"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={roomQty}
                  onChange={(e) => setRoomQty(e.target.value)}
                  title="Số phòng"
                  placeholder="Số phòng"
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-white focus:outline-none focus:border-rose-400"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={roomNights}
                  onChange={(e) => setRoomNights(e.target.value)}
                  title="Số đêm"
                  placeholder="Số đêm"
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-white focus:outline-none focus:border-rose-400"
                />
                <input
                  type="number"
                  min={0}
                  step={50000}
                  required
                  value={roomPrice}
                  onChange={(e) => setRoomPrice(e.target.value)}
                  placeholder="Giá / phòng / đêm"
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-rose-300 placeholder-gray-500 focus:outline-none focus:border-rose-400"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold transition-colors"
                >
                  + Thêm phòng
                </button>
              </form>
            </div>

            {/* 2. Play Places */}
            <div className="rounded-2xl bg-matte-850 border border-sport-cyan/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-sport-cyanBright flex items-center gap-2">
                  <i className="fa-solid fa-ticket" />
                  <span>2. Địa Điểm Đi Chơi (Tổng hợp từ lịch trình)</span>
                </h3>
                <span className="text-xs font-mono font-extrabold text-sport-cyanBright">
                  {totals.playCost.toLocaleString('vi-VN')} VNĐ
                </span>
              </div>
              <div className="space-y-2">
                {totals.playPlaces.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-1">
                    Chưa có địa điểm đi chơi nào trong lịch trình.
                  </p>
                ) : (
                  totals.playPlaces.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-matte-900 border border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {p.day || 'Ngày 1'} •{' '}
                          <span className="text-sport-cyanBright font-semibold">
                            {p.tag || 'Vui chơi'}
                          </span>
                          {(p.timeStart || p.timeEnd) &&
                            ` • ${p.timeStart || '--:--'} - ${p.timeEnd || '--:--'}`}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-extrabold text-sport-cyanBright shrink-0">
                        {Number(p.cost || 0).toLocaleString('vi-VN')} VNĐ
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 3. Food Places */}
            <div className="rounded-2xl bg-matte-850 border border-amber-500/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2">
                  <i className="fa-solid fa-utensils" />
                  <span>3. Chi Phí Ăn Uống (Theo Ngày • Sáng / Trưa / Tối)</span>
                </h3>
                <span className="text-xs font-mono font-extrabold text-amber-300">
                  {totals.foodCost.toLocaleString('vi-VN')} VNĐ
                </span>
              </div>
              <div className="space-y-2.5">
                {totals.foodPlaces.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-1">
                    Chưa có địa điểm tag &quot;Ăn uống&quot; nào trong lịch trình.
                  </p>
                ) : (
                  sortedFoodDays.map((day) => {
                    const items = foodDayGroups[day]
                      .slice()
                      .sort(
                        (a, b) =>
                          (mealOrder[inferMealSlot(a)] || 9) -
                          (mealOrder[inferMealSlot(b)] || 9)
                      );
                    const dayFoodSum = items.reduce(
                      (s, p) => s + (Number(p.cost) || 0),
                      0
                    );
                    return (
                      <div
                        key={day}
                        className="rounded-xl bg-matte-900 border border-amber-500/20 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-amber-300">
                            {day}
                          </span>
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {dayFoodSum.toLocaleString('vi-VN')} VNĐ
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {items.map((p) => {
                            const slot = inferMealSlot(p);
                            return (
                              <div
                                key={p.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-matte-850 border border-white/5"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <select
                                    value={slot}
                                    onChange={(e) =>
                                      handleUpdateMealType(p.id, e.target.value)
                                    }
                                    className="px-2 py-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-[11px] font-extrabold text-amber-300 focus:outline-none"
                                  >
                                    {(['Sáng', 'Trưa', 'Tối', 'Khác'] as const).map(
                                      (m) => (
                                        <option key={m} value={m}>
                                          Bữa {m}
                                        </option>
                                      )
                                    )}
                                  </select>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-white truncate">
                                      {p.name}
                                    </p>
                                    {(p.timeStart || p.timeEnd) && (
                                      <p className="text-[10px] font-mono text-gray-400">
                                        {p.timeStart || '--:--'} -{' '}
                                        {p.timeEnd || '--:--'}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-mono font-extrabold text-emerald-400 shrink-0">
                                  {Number(p.cost || 0).toLocaleString('vi-VN')} VNĐ
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 4. Extra Costs */}
            <div className="rounded-2xl bg-matte-850 border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                  <i className="fa-solid fa-receipt text-emerald-400" />
                  <span>4. Chi Phí Khác (Vé tàu xe, SIM, phát sinh...)</span>
                </h3>
                <span className="text-xs font-mono font-extrabold text-emerald-400">
                  {totals.extraTotal.toLocaleString('vi-VN')} VNĐ
                </span>
              </div>

              <div className="space-y-2">
                {totals.extraCosts.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-1">
                    Chưa có khoản chi phát sinh nào.
                  </p>
                ) : (
                  totals.extraCosts.map((c) => {
                    const amt = Number(c.amount) || 0;
                    const isPerPerson = c.mode === 'per_person';
                    const total = isPerPerson ? amt * totals.peopleCount : amt;
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-matte-900 border border-white/10"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {c.name}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            {isPerPerson
                              ? `${amt.toLocaleString('vi-VN')} VNĐ/người × ${
                                  totals.peopleCount
                                } người`
                              : 'Chi phí chung cả đoàn'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs font-mono font-extrabold text-emerald-400">
                            {total.toLocaleString('vi-VN')} VNĐ
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteExtraCost(c.id)}
                            title="Xóa khoản chi"
                            className="text-gray-500 hover:text-red-400 text-xs px-1"
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleAddExtraCost}
                className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  required
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="Khoản chi khác (VD: Vé máy bay, Thuê xe, SIM 4G...)"
                  className="sm:col-span-5 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
                <input
                  type="number"
                  min={0}
                  step={10000}
                  required
                  value={extraAmount}
                  onChange={(e) => setExtraAmount(e.target.value)}
                  placeholder="Số tiền (VNĐ)"
                  className="sm:col-span-3 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-sport-cyanBright placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
                <select
                  value={extraMode}
                  onChange={(e) =>
                    setExtraMode(
                      e.target.value === 'per_person' ? 'per_person' : 'group'
                    )
                  }
                  className="sm:col-span-2 px-2 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-sport-cyan"
                >
                  <option value="group">Cả nhóm</option>
                  <option value="per_person">× Số người</option>
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-sport-cyan hover:bg-sport-cyanBright text-matte-950 text-xs font-extrabold transition-colors"
                >
                  + Thêm
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* TAB 2: ACTUAL */
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-gray-400">
                Tạo từ <strong className="text-white">Chi phí dự kiến</strong> • Ghi
                nhận số tiền thực chi, ghi chú và nhiều người cùng thanh toán cho 1
                hoạt động.
              </p>
              <button
                type="button"
                onClick={syncActualFromPlanned}
                className="px-3.5 py-2 rounded-xl bg-sport-cyan/15 hover:bg-sport-cyan text-sport-cyanBright hover:text-matte-950 border border-sport-cyan/40 text-xs font-extrabold transition-all shrink-0"
              >
                <i className="fa-solid fa-rotate mr-1.5" />
                Đồng bộ từ Dự kiến
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-xl bg-matte-850 border border-emerald-500/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Tổng chi thực tế
                </p>
                <p className="text-xl font-extrabold font-mono text-emerald-400 mt-1.5">
                  {actualSum.toLocaleString('vi-VN')} VNĐ
                </p>
              </div>
              <div className="p-4 rounded-xl bg-matte-850 border border-white/10">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  So với Dự kiến
                </p>
                <p
                  className={`text-xl font-extrabold font-mono mt-1.5 ${
                    diff > 0
                      ? 'text-rose-400'
                      : diff < 0
                      ? 'text-emerald-400'
                      : 'text-white'
                  }`}
                >
                  {diff > 0 ? '+' : ''}
                  {diff.toLocaleString('vi-VN')} VNĐ
                </p>
              </div>
              <div className="p-4 rounded-xl bg-matte-850 border border-sport-cyan/30">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sport-cyanBright">
                  Bình quân / 1 người
                </p>
                <p className="text-xl font-extrabold font-mono text-sport-cyanBright mt-1.5">
                  {actualPerPerson.toLocaleString('vi-VN')} VNĐ
                </p>
              </div>
            </div>

            {/* Payer Summary */}
            <div className="rounded-2xl bg-matte-850 border border-white/10 p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                <i className="fa-solid fa-users-viewfinder text-sport-orange" />
                <span>Tổng Hợp Thanh Toán Theo Từng Người</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {Object.keys(byPayer).length === 0 ? (
                  <p className="text-xs text-gray-500 italic">
                    Chưa ghi nhận người thanh toán nào.
                  </p>
                ) : (
                  Object.entries(byPayer).map(([pName, paid]) => (
                    <div
                      key={pName}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-matte-900 border border-white/10 text-xs"
                    >
                      <span className="font-bold text-white">
                        <i className="fa-solid fa-user-check text-sport-orange mr-1" />
                        {pName}
                      </span>
                      <span className="font-mono font-extrabold text-emerald-400">
                        {paid.toLocaleString('vi-VN')} VNĐ
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Actual Expenses List */}
            <div className="space-y-3">
              {actuals.length === 0 ? (
                <div className="py-8 text-center rounded-2xl border border-dashed border-white/10 bg-matte-850/50">
                  <p className="text-xs text-gray-400">
                    Chưa có khoản chi thực tế nào. Bấm{' '}
                    <strong>&quot;Đồng bộ từ Dự kiến&quot;</strong> hoặc thêm mới ở
                    bên dưới.
                  </p>
                </div>
              ) : (
                actuals.map((a) => {
                  const payers = a.payers || [];
                  return (
                    <div
                      key={a.id}
                      className="rounded-2xl bg-matte-850 border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-bold text-sport-cyanBright mb-1">
                            {a.category || 'Khác'}
                          </span>
                          <h4 className="text-sm font-extrabold text-white">
                            {a.name}
                          </h4>
                          <p className="text-[11px] font-mono text-gray-400 mt-0.5">
                            Dự kiến:{' '}
                            {Number(a.plannedAmount || 0).toLocaleString('vi-VN')}{' '}
                            VNĐ
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div>
                            <label className="block text-[10px] uppercase text-gray-400 mb-0.5">
                              Thực tế (VNĐ)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              value={
                                rawInputs[`act-${a.id}-amt`] ??
                                String(Number(a.actualAmount || 0))
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                setRawInputValue(`act-${a.id}-amt`, val);
                                if (val.trim() !== '') {
                                  updateActualField(a.id, 'actualAmount', val);
                                }
                              }}
                              onBlur={() => clearRawInputValue(`act-${a.id}-amt`)}
                              className="w-36 px-2.5 py-1.5 rounded-lg bg-matte-900 border border-emerald-500/30 text-xs font-mono font-extrabold text-emerald-400 focus:outline-none focus:border-emerald-400"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteActualExpense(a.id)}
                            title="Xóa hoạt động"
                            className="text-gray-500 hover:text-red-400 text-xs px-1.5 mt-4"
                          >
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          value={a.note || ''}
                          onChange={(e) =>
                            updateActualField(a.id, 'note', e.target.value)
                          }
                          placeholder="Ghi chú (VD: Đã cọc trước, thanh toán qua thẻ...)"
                          className="w-full px-3 py-1.5 rounded-lg bg-matte-900 border border-white/10 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                        />
                      </div>

                      <div className="pt-2 border-t border-white/5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                              <i className="fa-solid fa-hand-holding-dollar text-sport-orange mr-1" />
                              Người thanh toán ({payers.length})
                            </span>
                            {payers.length > 0 && (() => {
                              const paidTotal = payers.reduce(
                                (s, p) => s + (Number(p.amount) || 0),
                                0
                              );
                              const payerDiff =
                                (Number(a.actualAmount) || 0) - paidTotal;
                              if (payerDiff === 0) {
                                return (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                                    Khớp tổng
                                  </span>
                                );
                              }
                              return (
                                <span
                                  className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                    payerDiff > 0
                                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                      : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                  }`}
                                >
                                  {payerDiff > 0
                                    ? `Còn thiếu ${payerDiff.toLocaleString('vi-VN')} VNĐ`
                                    : `Vượt ${Math.abs(payerDiff).toLocaleString('vi-VN')} VNĐ`}
                                </span>
                              );
                            })()}
                          </div>
                          <button
                            type="button"
                            onClick={() => addPayerToActual(a.id)}
                            className="px-2.5 py-1 rounded-lg bg-sport-orange/15 hover:bg-sport-orange text-sport-orange hover:text-white border border-sport-orange/30 text-[11px] font-bold transition-colors"
                          >
                            + Thêm người trả
                          </button>
                        </div>

                        {payers.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {payers.map((p) => (
                              <div
                                key={p.id}
                                className="p-2.5 rounded-xl bg-matte-900 border border-white/10 space-y-1.5"
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={p.name || ''}
                                    onChange={(e) =>
                                      updateActualPayer(
                                        a.id,
                                        p.id,
                                        'name',
                                        e.target.value
                                      )
                                    }
                                    placeholder="Tên người trả"
                                    className="flex-1 min-w-0 px-2 py-1 rounded-md bg-matte-850 border border-white/10 text-xs font-bold text-white focus:outline-none"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    step={10000}
                                    value={
                                      rawInputs[`payer-${p.id}-amt`] ??
                                      String(Number(p.amount || 0))
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setRawInputValue(`payer-${p.id}-amt`, val);
                                      if (val.trim() !== '') {
                                        updateActualPayer(
                                          a.id,
                                          p.id,
                                          'amount',
                                          val
                                        );
                                      }
                                    }}
                                    onBlur={() =>
                                      clearRawInputValue(`payer-${p.id}-amt`)
                                    }
                                    className="w-28 px-2 py-1 rounded-md bg-matte-850 border border-white/10 text-xs font-mono font-bold text-emerald-400 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => deleteActualPayer(a.id, p.id)}
                                    className="text-gray-500 hover:text-red-400 text-xs px-1"
                                  >
                                    <i className="fa-solid fa-xmark" />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={p.note || ''}
                                  onChange={(e) =>
                                    updateActualPayer(
                                      a.id,
                                      p.id,
                                      'note',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Ghi chú người trả (VD: Đã CK, trả tiền mặt...)"
                                  className="w-full px-2 py-1 rounded-md bg-matte-850 border border-white/5 text-[11px] text-gray-300 placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                                />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-gray-500 italic">
                            Chưa gán người thanh toán. Bấm &quot;+ Thêm người
                            trả&quot; để chia cho 1 hoặc nhiều người.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Add Custom Actual Expense */}
            <form
              onSubmit={handleAddCustomActual}
              className="rounded-2xl bg-matte-850 border border-white/10 p-4 space-y-3"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-sport-cyanBright">
                <i className="fa-solid fa-plus-circle mr-1.5" />
                Thêm Khoản Chi Thực Tế Mới
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="Tên hoạt động / khoản chi..."
                  className="sm:col-span-4 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
                <select
                  value={actCategory}
                  onChange={(e) => setActCategory(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-sport-cyan"
                >
                  <option value="Đi chơi">Đi chơi</option>
                  <option value="Ăn uống">Ăn uống</option>
                  <option value="Lưu trú">Lưu trú</option>
                  <option value="Di chuyển">Di chuyển</option>
                  <option value="Khác">Khác</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  required
                  value={actAmount}
                  onChange={(e) => setActAmount(e.target.value)}
                  placeholder="Thực chi (VNĐ)"
                  className="sm:col-span-3 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs font-mono font-bold text-emerald-400 placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
                <input
                  type="text"
                  value={actPayer}
                  onChange={(e) => setActPayer(e.target.value)}
                  placeholder="Người trả (VD: Minh)"
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={actNote}
                  onChange={(e) => setActNote(e.target.value)}
                  placeholder="Ghi chú thêm (tùy chọn)..."
                  className="flex-1 px-3 py-2 rounded-lg bg-matte-900 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sport-cyan"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-matte-950 text-xs font-extrabold transition-colors shrink-0"
                >
                  + Thêm khoản thực tế
                </button>
              </div>
            </form>
          </div>
        )}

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
