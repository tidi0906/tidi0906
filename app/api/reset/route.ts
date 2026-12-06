import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import {
  DEFAULT_REVIEWS,
  DEFAULT_TRIPS,
  hydrateReviewDefaults,
  hydrateTripDefaults,
} from '@/lib/default-data';

export async function POST(request: NextRequest) {
  if (process.env.ALLOW_RESET !== 'true') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const supabase = getSupabaseServerClient();

    const seededTrips = DEFAULT_TRIPS.map((trip, idx) => ({
      id: trip.id,
      data: hydrateTripDefaults(trip),
      sort_order: idx + 1,
    }));
    const seededReviews = DEFAULT_REVIEWS.map((rev, idx) => ({
      id: rev.id,
      data: hydrateReviewDefaults(rev),
      sort_order: idx + 1,
    }));

    // Prefer atomic PostgreSQL transaction via reset_demo_data RPC
    const { error: rpcErr } = await supabase.rpc('reset_demo_data', {
      p_trips: seededTrips,
      p_reviews: seededReviews,
    });

    if (rpcErr) {
      // Fallback if SQL RPC has not been applied yet: upsert seeded rows BEFORE deleting stale rows
      // so tables are never left empty if an insert/upsert fails.
      const { error: upTripsErr } = await supabase
        .from('trips')
        .upsert(seededTrips, { onConflict: 'id' });
      if (upTripsErr) {
        return NextResponse.json({ error: upTripsErr.message }, { status: 500 });
      }

      const { error: upRevsErr } = await supabase
        .from('reviews')
        .upsert(seededReviews, { onConflict: 'id' });
      if (upRevsErr) {
        return NextResponse.json({ error: upRevsErr.message }, { status: 500 });
      }

      const seededTripIds = new Set(seededTrips.map((t) => t.id));
      const { data: existingTrips } = await supabase.from('trips').select('id');
      const staleTripIds = (existingTrips || [])
        .map((r) => r.id)
        .filter((id) => !seededTripIds.has(id));
      if (staleTripIds.length > 0) {
        await supabase.from('trips').delete().in('id', staleTripIds);
      }

      const seededRevIds = new Set(seededReviews.map((r) => r.id));
      const { data: existingRevs } = await supabase.from('reviews').select('id');
      const staleRevIds = (existingRevs || [])
        .map((r) => r.id)
        .filter((id) => !seededRevIds.has(id));
      if (staleRevIds.length > 0) {
        await supabase.from('reviews').delete().in('id', staleRevIds);
      }
    }

    return NextResponse.json({
      trips: seededTrips.map((r) => r.data),
      reviews: seededReviews.map((r) => r.data),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
