'use client';

import { useEffect, useRef, useState } from 'react';
import type LType from 'leaflet';
import type { SpotPoolItem, Trip } from '@/lib/types';
import {
  GEOAPIFY_API_KEY,
  reverseGeocodeGeoapify,
  type GeocodeResult,
} from '@/lib/geo-client';

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

interface SpotsMiniMapProps {
  trip: Trip;
  filter: 'all' | 'play' | 'food';
  mapIsDark: boolean;
  pickMode: boolean;
  fitTrigger: number;
  focusSpotId: string | null;
  previewSearchItem: { item: GeocodeResult; idx: number } | null;
  onSelectPreviewSearch: (idx: number) => void;
  onPickCoordinate: (name: string, lat: number, lon: number) => void;
}

export default function SpotsMiniMap({
  trip,
  filter,
  mapIsDark,
  pickMode,
  fitTrigger,
  focusSpotId,
  previewSearchItem,
  onSelectPreviewSearch,
  onPickCoordinate,
}: SpotsMiniMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const tileLayerRef = useRef<LType.TileLayer | null>(null);
  const markersLayerRef = useRef<LType.LayerGroup | null>(null);
  const markerRefs = useRef<Record<string, LType.Marker>>({});
  const pickMarkerRef = useRef<LType.Marker | null>(null);
  const previewMarkerRef = useRef<LType.Marker | null>(null);
  const boundsRef = useRef<[number, number][]>([]);
  const [mapReady, setMapReady] = useState(false);

  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;

  const callbacksRef = useRef({ onSelectPreviewSearch, onPickCoordinate });
  callbacksRef.current = { onSelectPreviewSearch, onPickCoordinate };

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
      setTimeout(() => map.invalidateSize(), 120);

      map.on('click', async (e: LType.LeafletMouseEvent) => {
        if (!pickModeRef.current || !mapRef.current || !leafletRef.current) return;
        const lat = Number(e.latlng.lat.toFixed(6));
        const lon = Number(e.latlng.lng.toFixed(6));

        if (pickMarkerRef.current) {
          mapRef.current.removeLayer(pickMarkerRef.current);
        }
        const pinIcon = leafletRef.current.divIcon({
          className: 'spots-pick-pin',
          html: '<div style="width:32px;height:32px;border-radius:50%;background:#ff5e1a;border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;box-shadow:0 4px 12px rgba(255,94,26,0.7);"><i class="fa-solid fa-location-crosshairs"></i></div>',
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16],
        });
        pickMarkerRef.current = leafletRef.current
          .marker([lat, lon], { icon: pinIcon })
          .addTo(mapRef.current)
          .bindPopup(
            `<div style="font-size:11px;font-weight:700;">Đang lấy địa chỉ tại ${lat}, ${lon}...</div>`
          )
          .openPopup();

        const info = await reverseGeocodeGeoapify(lat, lon);
        if (!mounted || !pickMarkerRef.current) return;
        pickMarkerRef.current
          .setPopupContent(
            `
          <div style="min-width:170px;">
            <div style="font-size:10px;text-transform:uppercase;color:#ff5e1a;font-weight:800;">Tọa độ đã chọn</div>
            <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(info.name)}</div>
            <div style="font-size:11px;color:#9ca3af;margin-top:2px;">${lat}, ${lon}</div>
          </div>
        `
          )
          .openPopup();
        callbacksRef.current.onPickCoordinate(info.name, lat, lon);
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

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const tileUrl = mapIsDark
      ? `https://maps.geoapify.com/v1/tile/dark-matter/{z}/{x}/{y}.png?apiKey=${GEOAPIFY_API_KEY}`
      : `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${GEOAPIFY_API_KEY}`;
    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: 'Powered by Geoapify | &copy; OpenStreetMap',
      maxZoom: 20,
    }).addTo(map);
  }, [mapReady, mapIsDark]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.cursor = pickMode ? 'crosshair' : '';
    }
  }, [pickMode]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !L || !markersLayer) return;

    markersLayer.clearLayers();
    markerRefs.current = {};
    const bounds: [number, number][] = [];

    if (trip.baseHotel?.lat && trip.baseHotel?.lon) {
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
        <div style="min-width:160px;">
          <div style="font-size:10px;text-transform:uppercase;color:#fb7185;font-weight:800;">Chỗ ở</div>
          <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(
            trip.baseHotel.name || 'Chỗ ở'
          )}</div>
        </div>
      `);
      markersLayer.addLayer(hMarker);
      bounds.push([trip.baseHotel.lat, trip.baseHotel.lon]);
    }

    const spots: SpotPoolItem[] = Array.isArray(trip.spotPool) ? trip.spotPool : [];
    const filtered = spots.filter((p) => {
      if (!p.lat || !p.lon) return false;
      const isFood = (p.tag || 'Vui chơi') === 'Ăn uống';
      if (filter === 'play') return !isFood;
      if (filter === 'food') return isFood;
      return true;
    });

    filtered.forEach((p) => {
      if (!p.lat || !p.lon) return;
      const isFood = (p.tag || 'Vui chơi') === 'Ăn uống';
      const bg = isFood ? '#f59e0b' : '#38bdf8';
      const iconCls = isFood ? 'fa-utensils' : 'fa-location-dot';
      const pinIcon = L.divIcon({
        className: 'spots-modal-pin',
        html: `<div style="width:28px;height:28px;border-radius:50%;background:${bg};border:2.5px solid #ffffff;display:flex;align-items:center;justify-content:center;color:#07090e;font-size:11px;box-shadow:0 3px 10px rgba(0,0,0,0.45);"><i class="fa-solid ${iconCls}"></i></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const marker = L.marker([p.lat, p.lon], { icon: pinIcon }).bindPopup(`
        <div style="min-width:180px;">
          <div style="font-size:10px;text-transform:uppercase;color:${bg};font-weight:800;">${escapeHtml(
        p.tag || 'Vui chơi'
      )}</div>
          <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(
            p.name
          )}</div>
          <div style="font-size:11px;color:#34d399;font-weight:700;margin-top:2px;">${Number(
            p.cost || 0
          ).toLocaleString('vi-VN')} VNĐ • ★ ${Number(p.rating || 4.5).toFixed(1)}</div>
        </div>
      `);
      markersLayer.addLayer(marker);
      markerRefs.current[p.id] = marker;
      bounds.push([p.lat, p.lon]);
    });

    boundsRef.current = bounds;
    if (bounds.length === 1) {
      map.flyTo(bounds[0], 14, { duration: 0.6 });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [mapReady, trip, filter, fitTrigger]);

  useEffect(() => {
    if (!focusSpotId || !mapRef.current) return;
    const marker = markerRefs.current[focusSpotId];
    if (!marker) return;
    mapRef.current.flyTo(marker.getLatLng(), 16, { duration: 0.6 });
    marker.openPopup();
  }, [focusSpotId]);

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
      className: 'spots-preview-search-pin',
      html: `
        <div style="position:relative;width:36px;height:44px;display:flex;flex-direction:column;align-items:center;">
          <div style="width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,#ff5e1a,#f43f5e);border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(255,94,26,0.75);">
            <i class="fa-solid fa-location-crosshairs" style="transform:rotate(45deg);color:#ffffff;font-size:13px;"></i>
          </div>
        </div>
      `,
      iconSize: [36, 44],
      iconAnchor: [18, 40],
      popupAnchor: [0, -38],
    });

    const wrapper = document.createElement('div');
    wrapper.style.minWidth = '190px';
    wrapper.innerHTML = `
      <div style="font-size:10px;text-transform:uppercase;color:#ff5e1a;font-weight:800;">Địa điểm đang xem</div>
      <div style="font-weight:800;font-size:13px;margin-top:2px;">${escapeHtml(shortName)}</div>
      <div style="font-size:11px;color:#9ca3af;margin-top:2px;">${escapeHtml(item.display_name)}</div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '+ Chọn địa điểm này';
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

    map.flyTo([lat, lon], 16, { duration: 0.7 });
  }, [previewSearchItem]);

  return <div ref={containerRef} className="w-full h-64 sm:h-72 z-10" />;
}
