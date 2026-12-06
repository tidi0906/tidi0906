import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { DEFAULT_REVIEWS, hydrateReviewDefaults } from '@/lib/default-data';
import type { CarReview } from '@/lib/types';

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    const { data: rows, error } = await supabase
      .from('reviews')
      .select('id, data, sort_order')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!rows || rows.length === 0) {
      const seeded = DEFAULT_REVIEWS.map((rev, idx) => ({
        id: rev.id,
        data: hydrateReviewDefaults(rev),
        sort_order: idx + 1,
      }));
      const { error: seedError } = await supabase
        .from('reviews')
        .upsert(seeded, { onConflict: 'id', ignoreDuplicates: true });
      if (seedError) {
        return NextResponse.json({ error: seedError.message }, { status: 500 });
      }
      return NextResponse.json({ reviews: seeded.map((r) => r.data) });
    }

    const reviews = rows
      .filter(
        (r) =>
          r &&
          r.data &&
          typeof r.data === 'object' &&
          !Array.isArray(r.data)
      )
      .map((r) =>
        hydrateReviewDefaults(
          { ...(r.data as CarReview), id: (r.data as CarReview).id || r.id },
          { seed: false }
        )
      );
    return NextResponse.json({ reviews });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as Partial<CarReview>;
    if (!body || typeof body.name !== 'string' || !body.name.trim()) {
      return NextResponse.json(
        { error: 'Vehicle name is required.' },
        { status: 400 }
      );
    }

    const review: CarReview = hydrateReviewDefaults({
      ...(body as CarReview),
      id: body.id && typeof body.id === 'string' ? body.id : `rev-${Date.now()}`,
      name: body.name.trim(),
    });

    const supabase = getSupabaseServerClient();
    const { error } = await supabase.from('reviews').insert({
      id: review.id,
      data: review,
      sort_order: 0,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
