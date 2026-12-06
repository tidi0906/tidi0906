import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { DEFAULT_TRIPS, hydrateTripDefaults } from '@/lib/default-data';
import { sanitizeTripUrls } from '@/lib/url-safety';
import type { Trip } from '@/lib/types';

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    const { data: rows, error } = await supabase
      .from('trips')
      .select('id, data, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!rows || rows.length === 0) {
      const seeded = DEFAULT_TRIPS.map((trip, idx) => ({
        id: trip.id,
        data: hydrateTripDefaults(trip),
        sort_order: idx + 1,
      }));
      const { error: seedError } = await supabase
        .from('trips')
        .upsert(seeded, { onConflict: 'id', ignoreDuplicates: true });
      if (seedError) {
        return NextResponse.json({ error: seedError.message }, { status: 500 });
      }
      return NextResponse.json({ trips: seeded.map((r) => r.data) });
    }

    const trips = rows
      .filter(
        (r) =>
          r &&
          r.data &&
          typeof r.data === 'object' &&
          !Array.isArray(r.data)
      )
      .map((r) =>
        hydrateTripDefaults(
          { ...(r.data as Trip), id: (r.data as Trip).id || r.id },
          { seed: false }
        )
      );
    return NextResponse.json({ trips });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as Partial<Trip>;
    if (!body || typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json(
        { error: 'Trip title is required.' },
        { status: 400 }
      );
    }

    const trip: Trip = sanitizeTripUrls(
      hydrateTripDefaults({
        id:
          body.id && typeof body.id === 'string'
            ? body.id
            : `trip-${Date.now()}`,
        title: body.title.trim(),
        date: typeof body.date === 'string' ? body.date.trim() : '',
        cost: typeof body.cost === 'string' ? body.cost.trim() : '0 VNĐ',
        image: typeof body.image === 'string' ? body.image.trim() : '',
        baseHotel: body.baseHotel ?? null,
        places: Array.isArray(body.places) ? body.places : [],
        itinerary: Array.isArray(body.itinerary) ? body.itinerary : [],
        dayPlans: Array.isArray(body.dayPlans) ? body.dayPlans : undefined,
        checklist: Array.isArray(body.checklist) ? body.checklist : [],
        peopleCount: body.peopleCount,
        hotelRooms: body.hotelRooms,
        extraCosts: body.extraCosts,
        actualExpenses: body.actualExpenses,
        spotPool: body.spotPool,
      })
    );

    const supabase = getSupabaseServerClient();
    const { error } = await supabase.from('trips').insert({
      id: trip.id,
      data: trip,
      sort_order: 0,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
