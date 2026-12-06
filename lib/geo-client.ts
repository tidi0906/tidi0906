/** Returns same-origin tile proxy URL and attribution so API keys stay server-only. */
export function getMapTileConfig(isDark: boolean): { url: string; attribution: string } {
  return {
    url: isDark
      ? '/api/geo/tiles/dark-matter/{z}/{x}/{y}.png'
      : '/api/geo/tiles/osm-bright/{z}/{x}/{y}.png',
    attribution:
      'Powered by <a href="https://www.geoapify.com/" target="_blank">Geoapify</a> | &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
  };
}

export interface GeocodeResult {
  display_name: string;
  name?: string;
  lat: number | string;
  lon: number | string;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  coords: [number, number][] | null;
}

export interface MultiRouteLeg {
  distance: number;
  duration: number;
  coords?: [number, number][] | null;
  steps?: Array<{
    geometry?: {
      coordinates?: [number, number][];
    };
  }>;
}

export interface MultiRouteResult {
  distanceKm: number;
  durationMin: number;
  legs: MultiRouteLeg[];
  coords: [number, number][];
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function geocodeNominatim(query: string): Promise<GeocodeResult[]> {
  try {
    const geoUrl = `/api/geo?action=geocode&q=${encodeURIComponent(query)}`;
    const geoRes = await fetchWithTimeout(geoUrl);
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        if (geoData && Array.isArray(geoData.results)) {
          return geoData.results.map(
            (r: {
              formatted?: string;
              name?: string;
              address_line1?: string;
              address_line2?: string;
              lat: number;
              lon: number;
            }) => ({
              display_name:
                r.formatted ||
                [r.name, r.address_line1, r.address_line2].filter(Boolean).join(', '),
              name: r.name || r.address_line1 || (r.formatted || '').split(',')[0],
              lat: r.lat,
              lon: r.lon,
            })
          );
        }
      }
    } catch {
      // Fallback to Nominatim below
    }
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    query
  )}&limit=6&accept-language=vi`;
  const res = await fetchWithTimeout(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Geocoding error');
  return (await res.json()) as GeocodeResult[];
}

export async function reverseGeocodeGeoapify(
  lat: number,
  lon: number
): Promise<{ name: string; displayName: string }> {
  try {
    const url = `/api/geo?action=reverse&lat=${lat}&lon=${lon}`;
    const res = await fetchWithTimeout(url);
      if (res.ok) {
        const data = await res.json();
        const r = data?.results?.[0];
        if (r) {
          const displayName =
            r.formatted ||
            [r.name, r.address_line1, r.address_line2].filter(Boolean).join(', ');
          const shortName =
            r.name ||
            r.address_line1 ||
            (displayName ? displayName.split(',')[0] : '');
          return {
            name: shortName || `Điểm (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
            displayName: displayName || `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
          };
        }
      }
    } catch {
      // Fallback below
    }
  return {
    name: `Điểm đã ghim (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
    displayName: `Tọa độ: ${lat.toFixed(5)}, ${lon.toFixed(5)}`,
  };
}

export async function fetchOSRMRoute(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): Promise<RouteResult> {
  try {
    const geoUrl = `/api/geo?action=route&waypoints=${encodeURIComponent(
      `${lat1},${lon1}|${lat2},${lon2}`
    )}`;
    const geoRes = await fetchWithTimeout(geoUrl);
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const feat = geoData?.features?.[0];
        if (feat?.properties && feat?.geometry) {
          const rawCoords: [number, number][] =
            feat.geometry.type === 'MultiLineString'
              ? feat.geometry.coordinates.flat()
              : feat.geometry.coordinates || [];
          const coords: [number, number][] = rawCoords.map(([lon, lat]) => [lat, lon]);
          return {
            distanceKm: Number(((feat.properties.distance || 0) / 1000).toFixed(1)),
            durationMin: Math.max(1, Math.round((feat.properties.time || 0) / 60)),
            coords,
          };
        }
      }
    } catch {
      // Fallback to OSRM below
    }
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=full&geometries=geojson`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error('OSRM failed');
    const data = await res.json();
    if (data.code === 'Ok' && data.routes?.[0]) {
      const r = data.routes[0];
      const coords: [number, number][] = r.geometry.coordinates.map(
        ([lon, lat]: [number, number]) => [lat, lon]
      );
      return {
        distanceKm: Number((r.distance / 1000).toFixed(1)),
        durationMin: Math.max(1, Math.round(r.duration / 60)),
        coords,
      };
    }
  } catch {
    // Fallback to Haversine below
  }
  const km = Number(haversineKm(lat1, lon1, lat2, lon2).toFixed(1));
  return {
    distanceKm: km,
    durationMin: Math.max(1, Math.round(km * 1.8)),
    coords: null,
  };
}

export async function fetchOSRMMultiRoute(
  waypoints: Array<{ lat: number; lon: number; label: string }>
): Promise<MultiRouteResult | null> {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return null;
  try {
    const wpStr = waypoints.map((w) => `${w.lat},${w.lon}`).join('|');
    const geoUrl = `/api/geo?action=route&waypoints=${encodeURIComponent(wpStr)}`;
    const geoRes = await fetchWithTimeout(geoUrl);
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const feat = geoData?.features?.[0];
        if (feat?.properties && feat?.geometry) {
          const props = feat.properties;
          const geomCoords =
            feat.geometry.type === 'MultiLineString'
              ? feat.geometry.coordinates
              : [feat.geometry.coordinates];
          const rawLegs = Array.isArray(props.legs) ? props.legs : [];
          const legs: MultiRouteLeg[] = rawLegs.map(
            (l: { distance?: number; time?: number }, idx: number) => ({
              distance: Number(l.distance) || 0,
              duration: Number(l.time) || 0,
              coords: Array.isArray(geomCoords[idx])
                ? geomCoords[idx].map(([lon, lat]: [number, number]) => [lat, lon])
                : null,
            })
          );
          const allCoords: [number, number][] = [];
          legs.forEach((l) => {
            if (Array.isArray(l.coords)) l.coords.forEach((c) => allCoords.push(c));
          });
          if (legs.length === waypoints.length - 1) {
            return {
              distanceKm: Number(((props.distance || 0) / 1000).toFixed(1)),
              durationMin: Math.max(1, Math.round((props.time || 0) / 60)),
              legs,
              coords: allCoords,
            };
          }
        }
      }
    } catch {
      // Fallback to OSRM below
    }
  try {
    const coordStr = waypoints.map((w) => `${w.lon},${w.lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error('OSRM multi failed');
    const data = await res.json();
    if (data.code === 'Ok' && data.routes?.[0]) {
      const r = data.routes[0];
      return {
        distanceKm: Number((r.distance / 1000).toFixed(1)),
        durationMin: Math.max(1, Math.round(r.duration / 60)),
        legs: r.legs || [],
        coords: r.geometry.coordinates.map(([lon, lat]: [number, number]) => [
          lat,
          lon,
        ]),
      };
    }
  } catch {
    // Fallback below
  }
  return null;
}

export function extractLegCoords(leg: MultiRouteLeg): [number, number][] | null {
  if (!leg) return null;
  if (Array.isArray(leg.coords) && leg.coords.length > 1) return leg.coords;
  if (!Array.isArray(leg.steps)) return null;
  const coords: [number, number][] = [];
  leg.steps.forEach((step) => {
    if (step.geometry && Array.isArray(step.geometry.coordinates)) {
      step.geometry.coordinates.forEach(([lon, lat]) => {
        coords.push([lat, lon]);
      });
    }
  });
  return coords.length > 1 ? coords : null;
}
