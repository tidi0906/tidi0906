import { NextRequest, NextResponse } from 'next/server';
import { unauthorizedResponse, verifyAdminToken } from '@/lib/admin-auth';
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

  if (!verifyAdminToken(request)) {
    return unauthorizedResponse();
  }

  try {
    const supabase = getSupabaseServerClient();

    const { error: delTripsErr } = await supabase
      .from('trips')
      .delete()
      .neq('id', '');
    if (delTripsErr) {
      return NextResponse.json({ error: delTripsErr.message }, { status: 500 });
    }

    const { error: delRevsErr } = await supabase
      .from('reviews')
      .delete()
      .neq('id', '');
    if (delRevsErr) {
      return NextResponse.json({ error: delRevsErr.message }, { status: 500 });
    }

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

    const { error: insTripsErr } = await supabase.from('trips').insert(seededTrips);
    if (insTripsErr) {
      return NextResponse.json({ error: insTripsErr.message }, { status: 500 });
    }

    const { error: insRevsErr } = await supabase.from('reviews').insert(seededReviews);
    if (insRevsErr) {
      return NextResponse.json({ error: insRevsErr.message }, { status: 500 });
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
