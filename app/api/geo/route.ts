import { NextRequest, NextResponse } from 'next/server';

function getGeoapifyKey(): string {
  return (process.env.NEXT_GEOAPIFY_API_KEY || '').trim();
}

function parseCoord(raw: string | null, min: number, max: number): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

export async function GET(request: NextRequest) {
  const apiKey = getGeoapifyKey();
  const { searchParams } = request.nextUrl;
  const action = searchParams.get('action');

  if (action === 'geocode') {
    const q = (searchParams.get('q') || '').trim();
    if (!q || q.length > 200) {
      return NextResponse.json({ error: 'Invalid query.' }, { status: 400 });
    }
    if (apiKey) {
      try {
        const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
          q
        )}&limit=6&lang=vi&format=json&apiKey=${apiKey}`;
        const res = await fetch(url, {
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          return NextResponse.json(data);
        }
      } catch {
        // Fallback to Nominatim on server with compliant User-Agent
      }
    }
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      q
    )}&limit=6&accept-language=vi`;
    const nomRes = await fetch(nomUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Tidi0906/2.0 (https://tidi0906-20.vercel.app)',
      },
    });
    if (!nomRes.ok) {
      return NextResponse.json({ error: 'Upstream error.' }, { status: 502 });
    }
    const nomData = await nomRes.json();
    return NextResponse.json({ nominatim: nomData });
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Geoapify key is not configured.' },
      { status: 503 }
    );
  }

  if (action === 'reverse') {
    const lat = parseCoord(searchParams.get('lat'), -90, 90);
    const lon = parseCoord(searchParams.get('lon'), -180, 180);
    if (lat === null || lon === null) {
      return NextResponse.json({ error: 'Invalid coordinates.' }, { status: 400 });
    }
    const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&lang=vi&format=json&apiKey=${apiKey}`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Upstream error.' }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json(data);
  }

  if (action === 'route') {
    const rawWaypoints = (searchParams.get('waypoints') || '').trim();
    const parts = rawWaypoints.split('|').filter(Boolean);
    if (parts.length < 2 || parts.length > 25) {
      return NextResponse.json({ error: 'Invalid waypoints.' }, { status: 400 });
    }
    const normalized: string[] = [];
    for (const part of parts) {
      const [latStr, lonStr, ...rest] = part.split(',');
      if (rest.length > 0) {
        return NextResponse.json({ error: 'Invalid waypoint format.' }, { status: 400 });
      }
      const lat = parseCoord(latStr, -90, 90);
      const lon = parseCoord(lonStr, -180, 180);
      if (lat === null || lon === null) {
        return NextResponse.json({ error: 'Invalid waypoint coordinate.' }, { status: 400 });
      }
      normalized.push(`${lat},${lon}`);
    }
    const url = `https://api.geoapify.com/v1/routing?waypoints=${normalized.join(
      '|'
    )}&mode=drive&apiKey=${apiKey}`;
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Upstream error.' }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json(data);
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
