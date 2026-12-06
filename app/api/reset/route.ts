import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import { serverErrorResponse } from '@/lib/api-server-utils';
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
        return serverErrorResponse('reset:trips-upsert', upTripsErr);
      }

      const { error: upRevsErr } = await supabase
        .from('reviews')
        .upsert(seededReviews, { onConflict: 'id' });
      if (upRevsErr) {
        return serverErrorResponse('reset:reviews-upsert', upRevsErr);
      }

      const seededTripIds = new Set(seededTrips.map((t) => t.id));
      const { data: existingTrips, error: fetchTripsErr } = await supabase
        .from('trips')
        .select('id');
      if (fetchTripsErr) {
        return serverErrorResponse('reset:trips-fetch', fetchTripsErr);
      }
      const staleTripIds = (existingTrips || [])
        .map((r) => r.id)
        .filter((id) => !seededTripIds.has(id));
      if (staleTripIds.length > 0) {
        const { error: delStaleTripsErr } = await supabase
          .from('trips')
          .delete()
          .in('id', staleTripIds);
        if (delStaleTripsErr) {
          return serverErrorResponse('reset:trips-prune', delStaleTripsErr);
        }
      }

      const seededRevIds = new Set(seededReviews.map((r) => r.id));
      const { data: existingRevs, error: fetchRevsErr } = await supabase
        .from('reviews')
        .select('id');
      if (fetchRevsErr) {
        return serverErrorResponse('reset:reviews-fetch', fetchRevsErr);
      }
      const staleRevIds = (existingRevs || [])
        .map((r) => r.id)
        .filter((id) => !seededRevIds.has(id));
      if (staleRevIds.length > 0) {
        const { error: delStaleRevsErr } = await supabase
          .from('reviews')
          .delete()
          .in('id', staleRevIds);
        if (delStaleRevsErr) {
          return serverErrorResponse('reset:reviews-prune', delStaleRevsErr);
        }
      }
    }

    return NextResponse.json({
      trips: seededTrips.map((r) => r.data),
      reviews: seededReviews.map((r) => r.data),
    });
  } catch (err) {
    return serverErrorResponse('reset', err);
  }
}
