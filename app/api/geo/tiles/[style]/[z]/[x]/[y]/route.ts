import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_STYLES = new Set(['dark-matter', 'osm-bright']);

type RouteContext = {
  params: Promise<{ style: string; z: string; x: string; y: string }>;
};

function parseTileInt(raw: string, max?: number): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0) return null;
  if (max !== undefined && n > max) return null;
  return n;
}

function getFallbackTileUrl(style: string, z: number, x: number, y: number): string {
  return style === 'dark-matter'
    ? `https://a.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}.png`
    : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { style, z: rawZ, x: rawX, y: rawY } = await context.params;

  if (!ALLOWED_STYLES.has(style)) {
    return NextResponse.json({ error: 'Invalid map style.' }, { status: 400 });
  }

  const cleanY = rawY.endsWith('.png') ? rawY.slice(0, -4) : rawY;
  const z = parseTileInt(rawZ, 22);
  const x = parseTileInt(rawX);
  const y = parseTileInt(cleanY);

  if (z === null || x === null || y === null) {
    return NextResponse.json({ error: 'Invalid tile coordinates.' }, { status: 400 });
  }

  const apiKey = (process.env.NEXT_GEOAPIFY_API_KEY || '').trim();
  if (!apiKey) {
    return NextResponse.redirect(getFallbackTileUrl(style, z, x, y), 307);
  }

  try {
    const upstreamUrl = `https://maps.geoapify.com/v1/tile/${style}/${z}/${x}/${y}.png?apiKey=${apiKey}`;
    const res = await fetch(upstreamUrl, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.redirect(getFallbackTileUrl(style, z, x, y), 307);
    }
    const contentType = res.headers.get('content-type') || 'image/png';
    const body = await res.arrayBuffer();
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=604800',
      },
    });
  } catch {
    return NextResponse.redirect(getFallbackTileUrl(style, z, x, y), 307);
  }
}
