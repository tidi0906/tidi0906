import { NextRequest, NextResponse } from 'next/server';
import { requireAdminToken } from '@/lib/admin-auth';
import {
  parseJsonBodyWithLimit,
  serverErrorResponse,
} from '@/lib/api-server-utils';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { hydrateReviewDefaults } from '@/lib/default-data';
import type { CarReview } from '@/lib/types';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Review id is required.' }, { status: 400 });
    }

    const parsed = await parseJsonBodyWithLimit<
      Partial<CarReview> & { sort_order?: unknown }
    >(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Invalid review payload.' },
        { status: 400 }
      );
    }

    if (body.id !== undefined && body.id !== id) {
      return NextResponse.json(
        { error: 'Review id in body does not match path.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from('reviews')
      .select('data')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) {
      return serverErrorResponse('reviews:put', fetchError);
    }
    if (!existing) {
      return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }

    const { sort_order: rawSortOrder, ...reviewFields } = body;
    const merged: CarReview = {
      ...(existing.data as CarReview),
      ...reviewFields,
      id,
    };

    const review = hydrateReviewDefaults(merged, { seed: false });
    const updatePayload: {
      data: CarReview;
      updated_at: string;
      sort_order?: number;
    } = {
      data: review,
      updated_at: new Date().toISOString(),
    };
    if (
      typeof rawSortOrder === 'number' &&
      Number.isInteger(rawSortOrder)
    ) {
      updatePayload.sort_order = rawSortOrder;
    }

    const { data: updatedRows, error } = await supabase
      .from('reviews')
      .update(updatePayload)
      .eq('id', id)
      .select('id');

    if (error) {
      return serverErrorResponse('reviews:put', error);
    }
    if (!updatedRows || updatedRows.length === 0) {
      return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }

    return NextResponse.json({ review });
  } catch (err) {
    return serverErrorResponse('reviews:put', err);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Review id is required.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const { data: deletedRows, error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      return serverErrorResponse('reviews:delete', error);
    }
    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return serverErrorResponse('reviews:delete', err);
  }
}
