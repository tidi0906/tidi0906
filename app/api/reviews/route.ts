import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import {
  parseJsonBodyWithLimit,
  serverErrorResponse,
} from '@/lib/api-server-utils';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { hydrateReviewDefaults } from '@/lib/default-data';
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
      return serverErrorResponse('reviews:get', error);
    }

    if (!rows || rows.length === 0) {
      return NextResponse.json({ reviews: [] });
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
    return serverErrorResponse('reviews:get', err);
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const parsed = await parseJsonBodyWithLimit<Partial<CarReview>>(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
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
      return serverErrorResponse('reviews:post', error);
    }

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    return serverErrorResponse('reviews:post', err);
  }
}
