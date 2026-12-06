'use client';

import { useEffect, useRef, useState } from 'react';
import type LType from 'leaflet';
import type { Trip, TripPlace } from '@/lib/types';
import { calcDurationLabel, hasValidCoords } from '@/lib/travel-helpers';
import {
  extractLegCoords,
  fetchOSRMMultiRoute,
  fetchOSRMRoute,
  getMapTileConfig,
  reverseGeocodeGeoapify,
  type GeocodeResult,
} from '@/lib/geo-client';

const ROUTE_LEG_COLORS = [
  '#22d3ee',
  '#ff5e1a',
  '#10b981',
  '#a855f7',
  '#f59e0b',
  '#ec4899',
  '#38bdf8',
  '#84cc16',
];
const RETURN_LEG_COLOR = '#fb7185';

function getLegColor(legIndex: number, totalLegs: number, hasHotel: boolean) {
  if (hasHotel && totalLegs > 1 && legIndex === totalLegs - 1) {
    return RETURN_LEG_COLOR;
  }
  return ROUTE_LEG_COLORS[legIndex % ROUTE_LEG_COLORS.length];
}

/** Avoid Leaflet flyTo division-by-zero (NaN, NaN) when map container was hidden. */
function safeFlyTo(
  map: LType.Map,
  container: HTMLElement | null,
  lat: number,
  lon: number,
  zoom: number,
  duration = 0.7
) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
  const run = () => {
    map.invalidateSize({ animate: false });
    const size = map.getSize();
    if (size.x > 0 && size.y > 0) {
      map.flyTo([lat, lon], zoom, { duration });
    } else {
      map.setView([lat, lon], zoom, { animate: false });
    }
  };
  if (container && (container.clientWidth === 0 || container.clientHeight === 0)) {
    requestAnimationFrame(run);
    return;
  }
  run();
}

function safeFitBounds(
  map: LType.Map,
  container: HTMLElement | null,
  bounds: LType.LatLngBoundsExpression,
  options?: LType.FitBoundsOptions
) {
  const run = () => {
    map.invalidateSize({ animate: false });
    const size = map.getSize();
    if (size.x > 0 && size.y > 0) {
      map.fitBounds(bounds, options);
    }
  };
  if (container && (container.clientWidth === 0 || container.clientHeight === 0)) {
    requestAnimationFrame(run);
    return;
  }
  run();
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface PickedPoint {
  name: string;
  displayName: string;
  lat: number;
  lon: number;
}

interface TravelMapProps {
  trip: Trip | null;
  mapIsDark: boolean;
  mapPickMode: boolean;
  activeRoutePlaceId: string | null;
  activeRouteDay: string | null;
  previewSearchItem: { item: GeocodeResult; idx: number } | null;
  fitTrigger: number;
  focusHotelTrigger: number;
  focusPlaceTrigger?: number;
  mobileOpen?: boolean;
  onSelectPlaceMarker: (placeId: string) => void;
  onSelectPreviewSearch: (idx: number) => void;
  onPickPointFromMap: (pt: PickedPoint) => void;
  onLegStatsResolved: (
    statsMap: Record<string, { distanceKm: number; durationMin: number }>
  ) => void;
  onPlaceRouteResolved: (
    placeId: string,
    distanceKm: number,
    durationMin: number,
    routeCoords: [number, number][] | null
  ) => void;
}

export default function TravelMap({
  trip,
  mapIsDark,
  mapPickMode,
  activeRoutePlaceId,
  activeRouteDay,
  previewSearchItem,
  fitTrigger,
  focusHotelTrigger,
  focusPlaceTrigger = 0,
  mobileOpen = false,
  onSelectPlaceMarker,
  onSelectPreviewSearch,
  onPickPointFromMap,
  onLegStatsResolved,
  onPlaceRouteResolved,
}: TravelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const tileLayerRef = useRef<LType.TileLayer | null>(null);
  const markersLayerRef = useRef<LType.LayerGroup | null>(null);
  const routeLayerRef = useRef<LType.LayerGroup | null>(null);
  const previewMarkerRef = useRef<LType.Marker | null>(null);
  const lastAutoFitTripIdRef = useRef<string | null>(null);
  const lastFitTriggerRef = useRef<number>(fitTrigger);
  const lastSingleRouteKeyRef = useRef<string | null>(null);
  const lastDayRouteKeyRef = useRef<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const pickModeRef = useRef(mapPickMode);
  const callbacksRef = useRef({
    onSelectPlaceMarker,
    onSelectPreviewSearch,
    onPickPointFromMap,
    onLegStatsResolved,
    onPlaceRouteResolved,
  });

  useEffect(() => {
    pickModeRef.current = mapPickMode;
    callbacksRef.current = {
      onSelectPlaceMarker,
      onSelectPreviewSearch,
      onPickPointFromMap,
      onLegStatsResolved,
      onPlaceRouteResolved,
    };
  });

  // Initialize Leaflet map once
  useEffect(() => {
    let mounted = true;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!mounted || !containerRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerRef.current, { zoomControl: true }).setView(
        [21.0285, 105.8542],
        6
      );
      mapRef.current = map;
      markersLayerRef.current = L.layerGroup().addTo(map);
      routeLayerRef.current = L.layerGroup().addTo(map);

      map.on('click', async (e: LType.LeafletMouseEvent) => {
        if (!pickModeRef.current || !mapRef.current || !leafletRef.current) return;
        const lat = Number(e.latlng.lat.toFixed(6));
        const lon = Number(e.latlng.lng.toFixed(6));

        if (previewMarkerRef.current) {
          mapRef.current.removeLayer(previewMarkerRef.current);
          previewMarkerRef.current = null;
        }

        const pinIcon = leafletRef.current.divIcon({
          className: 'preview-search-pin',
          html: `
            <div style="position:relative;width:38px;height:46px;display:flex;flex-direction:column;align-items:center;">
              <div style="width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,#ff5e1a,#f43f5e);border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(255,94,26,0.75);">
                <i class="fa-solid fa-location-crosshairs" style="transform:rotate(45deg);color:#ffffff;font-size:14px;"></i>
              </div>
            </div>
          `,
          iconSize: [38, 46],
          iconAnchor: [19, 42],
          popupAnchor: [0, -40],
        });

        const marker = leafletRef.current
          .marker([lat, lon], { icon: pinIcon, zIndexOffset: 1000 })
          .addTo(mapRef.current)
          .bindPopup(
            '<div style="font-size:12px;font-weight:700;">Đang lấy tên địa điểm...</div>'
          )
          .openPopup();
        previewMarkerRef.current = marker;

        const info = await reverseGeocodeGeoapify(lat, lon);
        if (!mounted || !previewMarkerRef.current) return;

        const wrapper = document.createElement('div');
        wrapper.style.minWidth = '200px';
        wrapper.innerHTML = `
          <div style="font-size:10px;text-transform:uppercase;color:#ff5e1a;font-weight:800;">Điểm đã chọn trên Map</div>
          <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(info.name)}</div>
          <div style="font-size:11px;color:#9ca3af;margin-top:2px;">${escapeHtml(info.displayName)}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = '+ Thêm điểm này vào kế hoạch';
        btn.style.cssText =
          'margin-top:8px;width:100%;padding:6px 10px;border-radius:8px;background:#ff5e1a;color:#ffffff;font-weight:800;font-size:11px;border:none;cursor:pointer;';
        btn.onclick = () => {
          callbacksRef.current.onPickPointFromMap({
            name: info.name,
            displayName: info.displayName,
            lat,
            lon,
          });
          if (previewMarkerRef.current && mapRef.current) {
            mapRef.current.removeLayer(previewMarkerRef.current);
            previewMarkerRef.current = null;
          }
        };
        wrapper.appendChild(btn);

        previewMarkerRef.current.setPopupContent(wrapper).openPopup();
      });

      setMapReady(true);
    }

    init();

    return () => {
      mounted = false;
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update tile layer when theme changes or map finishes initializing
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const { url, attribution: attr } = getMapTileConfig(mapIsDark);
    tileLayerRef.current = L.tileLayer(url, { attribution: attr, maxZoom: 20 }).addTo(
      map
    );
  }, [mapReady, mapIsDark]);

  // Update cursor in pick mode
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.cursor = mapPickMode ? 'crosshair' : '';
    }
  }, [mapPickMode]);

  // Render markers when trip or active states change
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const markersLayer = markersLayerRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !L || !markersLayer || !routeLayer || !trip) return;

    map.invalidateSize();
    markersLayer.clearLayers();
    if (!activeRouteDay && !activeRoutePlaceId) {
      routeLayer.clearLayers();
    }

    const bounds: [number, number][] = [];

    if (hasValidCoords(trip.baseHotel)) {
      const hotelIcon = L.divIcon({
        className: 'custom-hotel-pin',
        html: '<div style="width:34px;height:34px;border-radius:50%;background:#f43f5e;border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(244,63,94,0.65);color:#fff;font-size:14px;"><i class="fa-solid fa-hotel"></i></div>',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -18],
      });
      const hMarker = L.marker([trip.baseHotel.lat, trip.baseHotel.lon], {
        icon: hotelIcon,
      }).bindPopup(`
        <div style="min-width:170px;">
          <div style="font-size:10px;text-transform:uppercase;color:#fb7185;font-weight:800;">Khu vực lưu trú (Điểm gốc)</div>
          <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(trip.baseHotel.name)}</div>
        </div>
      `);
      markersLayer.addLayer(hMarker);
      bounds.push([trip.baseHotel.lat, trip.baseHotel.lon]);
    }

    const dayCounters: Record<string, number> = {};
    (trip.places || []).forEach((p: TripPlace) => {
      if (!hasValidCoords(p)) return;
      const d = p.day || 'Ngày 1';
      dayCounters[d] = (dayCounters[d] || 0) + 1;
      if (activeRouteDay && d !== activeRouteDay) return;
      const orderInDay = dayCounters[d];
      const isDayActive = activeRouteDay === d;
      const bg = isDayActive ? '#ff5e1a' : '#0ea5e9';

      const numberedIcon = L.divIcon({
        className: 'custom-numbered-pin',
        html: `<div style="width:30px;height:30px;border-radius:50%;background:${bg};border:2.5px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.55);color:#fff;font-size:12px;font-weight:800;font-family:'JetBrains Mono',monospace;">${orderInDay}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        popupAnchor: [0, -15],
      });

      const durText = p.playDuration || calcDurationLabel(p.timeStart, p.timeEnd);
      const timeHtml =
        p.timeStart || p.timeEnd
          ? `<div style="font-size:11px;color:#e5e7eb;font-weight:700;margin-top:2px;">🕒 ${escapeHtml(
              p.timeStart || '--:--'
            )} - ${escapeHtml(p.timeEnd || '--:--')}${
              durText ? ` (${escapeHtml(durText)})` : ''
            }</div>`
          : '';

      const pMarker = L.marker([p.lat, p.lon], { icon: numberedIcon }).bindPopup(`
        <div style="min-width:190px;">
          <div style="font-size:10px;text-transform:uppercase;color:#38bdf8;font-weight:800;">${escapeHtml(
            d
          )} • Điểm #${orderInDay} • ★ ${Number(p.rating || 4.5).toFixed(1)}/5</div>
          <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(
            p.name
          )}</div>
          ${timeHtml}
          <div style="font-size:11px;color:#9ca3af;margin-top:3px;">Cách chỗ ở: ${
            p.distanceKm ?? '?'
          } km (~${p.durationMin ?? '?'} phút)</div>
          <div style="font-size:11px;color:#34d399;font-weight:700;margin-top:2px;">Chi phí: ${Number(
            p.cost || 0
          ).toLocaleString('vi-VN')} VNĐ</div>
        </div>
      `);
      pMarker.on('click', () => {
        callbacksRef.current.onSelectPlaceMarker(p.id);
      });
      markersLayer.addLayer(pMarker);
      bounds.push([p.lat, p.lon]);
    });

    const shouldAutoFit =
      lastAutoFitTripIdRef.current !== trip.id ||
      lastFitTriggerRef.current !== fitTrigger;
    lastAutoFitTripIdRef.current = trip.id;
    lastFitTriggerRef.current = fitTrigger;

    if (
      shouldAutoFit &&
      bounds.length > 0 &&
      !activeRoutePlaceId &&
      !activeRouteDay
    ) {
      safeFitBounds(map, containerRef.current, bounds, {
        padding: [45, 45],
        maxZoom: 14,
      });
    }
  }, [mapReady, trip, activeRouteDay, activeRoutePlaceId, fitTrigger]);

  // Draw route to single selected place
  useEffect(() => {
    let cancelled = false;
    async function drawSingleRoute() {
      const map = mapRef.current;
      const L = leafletRef.current;
      const routeLayer = routeLayerRef.current;
      if (!map || !L || !routeLayer || !trip || !activeRoutePlaceId || activeRouteDay) {
        return;
      }

      routeLayer.clearLayers();
      const place = (trip.places || []).find((p) => p.id === activeRoutePlaceId);
      if (!hasValidCoords(place)) return;

      const routeKey = `${trip.id}:${activeRoutePlaceId}:${focusPlaceTrigger}:${place.lat},${place.lon}:${trip.baseHotel?.lat ?? ''},${trip.baseHotel?.lon ?? ''}`;
      const shouldFit = lastSingleRouteKeyRef.current !== routeKey;
      lastSingleRouteKeyRef.current = routeKey;

      if (hasValidCoords(trip.baseHotel)) {
        let coords =
          Array.isArray(place.routeCoords) && place.routeCoords.length > 1
            ? place.routeCoords
            : null;
        if (!coords) {
          const osrm = await fetchOSRMRoute(
            trip.baseHotel.lat,
            trip.baseHotel.lon,
            place.lat,
            place.lon
          );
          if (cancelled) return;
          coords = osrm.coords;
          if (osrm.coords) {
            callbacksRef.current.onPlaceRouteResolved(
              place.id,
              osrm.distanceKm,
              osrm.durationMin,
              osrm.coords
            );
          }
        }
        if (coords) {
          const poly = L.polyline(coords, {
            color: '#ff5e1a',
            weight: 4.5,
            opacity: 0.9,
          });
          routeLayer.addLayer(poly);
          if (shouldFit) {
            safeFitBounds(map, containerRef.current, poly.getBounds(), {
              padding: [55, 55],
              maxZoom: 15,
            });
          }
        } else {
          const straight = L.polyline(
            [
              [trip.baseHotel.lat, trip.baseHotel.lon],
              [place.lat, place.lon],
            ],
            { color: '#22d3ee', weight: 3.5, dashArray: '8 8', opacity: 0.85 }
          );
          routeLayer.addLayer(straight);
          if (shouldFit) {
            safeFitBounds(map, containerRef.current, straight.getBounds(), {
              padding: [55, 55],
              maxZoom: 15,
            });
          }
        }
      } else if (shouldFit) {
        safeFlyTo(map, containerRef.current, place.lat, place.lon, 15, 0.7);
      }
    }
    drawSingleRoute();
    return () => {
      cancelled = true;
    };
  }, [mapReady, trip, activeRoutePlaceId, activeRouteDay, focusPlaceTrigger]);

  // Draw multi-leg route for an entire day
  useEffect(() => {
    let cancelled = false;
    async function drawDayRoute() {
      const map = mapRef.current;
      const L = leafletRef.current;
      const routeLayer = routeLayerRef.current;
      if (!map || !L || !routeLayer || !trip || !activeRouteDay) return;

      routeLayer.clearLayers();
      const dayPlaces = (trip.places || []).filter(
        (p) => (p.day || 'Ngày 1') === activeRouteDay && hasValidCoords(p)
      );
      if (dayPlaces.length === 0) return;

      const dayRouteKey = `${trip.id}:${activeRouteDay}:${trip.baseHotel?.lat ?? ''},${trip.baseHotel?.lon ?? ''}:${dayPlaces
        .map((p) => `${p.id}@${p.lat},${p.lon}`)
        .join('|')}`;
      const shouldFitDay = lastDayRouteKeyRef.current !== dayRouteKey;
      lastDayRouteKeyRef.current = dayRouteKey;

      const hasHotel = hasValidCoords(trip.baseHotel);
      const waypoints: Array<{ lat: number; lon: number; label: string }> = [];
      if (hasHotel && trip.baseHotel) {
        waypoints.push({
          lat: trip.baseHotel.lat,
          lon: trip.baseHotel.lon,
          label: trip.baseHotel.name || 'Chỗ ở',
        });
      }
      dayPlaces.forEach((p, i) => {
        if (hasValidCoords(p)) {
          waypoints.push({
            lat: p.lat,
            lon: p.lon,
            label: `Điểm ${i + 1}: ${p.name}`,
          });
        }
      });
      if (hasHotel && trip.baseHotel) {
        waypoints.push({
          lat: trip.baseHotel.lat,
          lon: trip.baseHotel.lon,
          label: trip.baseHotel.name || 'Chỗ ở',
        });
      }

      if (waypoints.length === 1) {
        safeFlyTo(
          map,
          containerRef.current,
          waypoints[0].lat,
          waypoints[0].lon,
          15,
          0.7
        );
        return;
      }

      const totalLegs = waypoints.length - 1;
      const allBounds: [number, number][] = [];
      const multi = await fetchOSRMMultiRoute(waypoints);
      if (cancelled) return;

      if (multi && Array.isArray(multi.legs) && multi.legs.length === totalLegs) {
        const resolvedStats: Record<
          string,
          { distanceKm: number; durationMin: number }
        > = {};

        multi.legs.forEach((leg, i) => {
          const fromPt = waypoints[i];
          const toPt = waypoints[i + 1];
          const km = Number((leg.distance / 1000).toFixed(1));
          const min = Math.max(1, Math.round(leg.duration / 60));

          const key = `${fromPt.lat},${fromPt.lon}->${toPt.lat},${toPt.lon}`;
          resolvedStats[key] = { distanceKm: km, durationMin: min };

          const legCoords = extractLegCoords(leg) || [
            [fromPt.lat, fromPt.lon],
            [toPt.lat, toPt.lon],
          ];
          const isReturn = hasHotel && totalLegs > 1 && i === totalLegs - 1;
          const legColor = getLegColor(i, totalLegs, hasHotel);

          const poly = L.polyline(legCoords, {
            color: legColor,
            weight: 5,
            opacity: 0.92,
            dashArray: isReturn ? '9 6' : undefined,
          }).bindTooltip(
            `${fromPt.label} → ${toPt.label} (${km} km • ~${min} phút)`,
            { sticky: true }
          );

          routeLayer.addLayer(poly);
          legCoords.forEach((c) => allBounds.push(c));
        });

        callbacksRef.current.onLegStatsResolved(resolvedStats);
        if (allBounds.length > 0 && shouldFitDay) {
          safeFitBounds(map, containerRef.current, allBounds, {
            padding: [55, 55],
            maxZoom: 15,
          });
        }
      } else {
        for (let i = 0; i < totalLegs; i++) {
          const fromPt = waypoints[i];
          const toPt = waypoints[i + 1];
          const isReturn = hasHotel && totalLegs > 1 && i === totalLegs - 1;
          const legColor = getLegColor(i, totalLegs, hasHotel);
          const straight = L.polyline(
            [
              [fromPt.lat, fromPt.lon],
              [toPt.lat, toPt.lon],
            ],
            {
              color: legColor,
              weight: 4.5,
              dashArray: isReturn ? '9 6' : '6 4',
              opacity: 0.9,
            }
          ).bindTooltip(`${fromPt.label} → ${toPt.label}`, { sticky: true });
          routeLayer.addLayer(straight);
          allBounds.push([fromPt.lat, fromPt.lon], [toPt.lat, toPt.lon]);
        }
        if (allBounds.length > 0 && shouldFitDay) {
          safeFitBounds(map, containerRef.current, allBounds, {
            padding: [55, 55],
            maxZoom: 15,
          });
        }
      }
    }
    drawDayRoute();
    return () => {
      cancelled = true;
    };
  }, [mapReady, trip, activeRouteDay]);

  // Focus hotel trigger
  useEffect(() => {
    if (!focusHotelTrigger || !mapRef.current || !trip?.baseHotel) return;
    safeFlyTo(
      mapRef.current,
      containerRef.current,
      trip.baseHotel.lat,
      trip.baseHotel.lon,
      15,
      0.7
    );
  }, [focusHotelTrigger, trip?.baseHotel]);

  // Preview search result marker
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (previewMarkerRef.current) {
      map.removeLayer(previewMarkerRef.current);
      previewMarkerRef.current = null;
    }

    if (!previewSearchItem) return;
    const { item, idx } = previewSearchItem;
    const lat = parseFloat(String(item.lat));
    const lon = parseFloat(String(item.lon));
    if (isNaN(lat) || isNaN(lon)) return;

    const shortName = item.name || item.display_name.split(',')[0];
    const pinIcon = L.divIcon({
      className: 'preview-search-pin',
      html: `
        <div style="position:relative;width:38px;height:46px;display:flex;flex-direction:column;align-items:center;">
          <div style="width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,#ff5e1a,#f43f5e);border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(255,94,26,0.75);">
            <i class="fa-solid fa-location-crosshairs" style="transform:rotate(45deg);color:#ffffff;font-size:14px;"></i>
          </div>
        </div>
      `,
      iconSize: [38, 46],
      iconAnchor: [19, 42],
      popupAnchor: [0, -40],
    });

    const wrapper = document.createElement('div');
    wrapper.style.minWidth = '190px';
    wrapper.innerHTML = `
      <div style="font-size:10px;text-transform:uppercase;color:#ff5e1a;font-weight:800;">Vị trí đang xem</div>
      <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(shortName)}</div>
      <div style="font-size:11px;color:#9ca3af;margin-top:2px;">${escapeHtml(item.display_name)}</div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '+ Chọn vào kế hoạch';
    btn.style.cssText =
      'margin-top:8px;width:100%;padding:5px 10px;border-radius:8px;background:#06b6d4;color:#07090e;font-weight:800;font-size:11px;border:none;cursor:pointer;';
    btn.onclick = () => callbacksRef.current.onSelectPreviewSearch(idx);
    wrapper.appendChild(btn);

    previewMarkerRef.current = L.marker([lat, lon], {
      icon: pinIcon,
      zIndexOffset: 1000,
    })
      .addTo(map)
      .bindPopup(wrapper)
      .openPopup();

    safeFlyTo(map, containerRef.current, lat, lon, 16, 0.7);
  }, [previewSearchItem]);

  useEffect(() => {
    if (!mobileOpen || !mapRef.current) return;
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [mobileOpen]);

  return (
    <div
      ref={containerRef}
      id="travel-map"
      className="w-full h-[calc(100dvh-7.5rem)] lg:h-[calc(100vh-11rem)] lg:min-h-[460px] z-10"
    />
  );
}
