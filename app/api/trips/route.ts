import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import {
  parseJsonBodyWithLimit,
  serverErrorResponse,
} from '@/lib/api-server-utils';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { hydrateTripDefaults } from '@/lib/default-data';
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
      return serverErrorResponse('trips:get', error);
    }

    if (!rows || rows.length === 0) {
      return NextResponse.json({ trips: [] });
    }

    const trips = rows
      .filter(
        (r) =>
          r &&
          r.data &&
          typeof r.data === 'object' &&
          !Array.isArray(r.data)
      )
      .map((r) => ({
        ...hydrateTripDefaults(
          { ...(r.data as Trip), id: (r.data as Trip).id || r.id },
          { seed: false }
        ),
        sort_order: typeof r.sort_order === 'number' ? r.sort_order : 0,
      }));
    return NextResponse.json({ trips });
  } catch (err) {
    return serverErrorResponse('trips:get', err);
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const parsed = await parseJsonBodyWithLimit<Partial<Trip>>(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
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
      return serverErrorResponse('trips:post', error);
    }

    return NextResponse.json({ trip }, { status: 201 });
  } catch (err) {
    return serverErrorResponse('trips:post', err);
  }
}
