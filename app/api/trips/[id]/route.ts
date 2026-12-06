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

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Trip id is required.' }, { status: 400 });
    }

    const parsed = await parseJsonBodyWithLimit<
      Partial<Trip> & { sort_order?: unknown }
    >(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid trip payload.' }, { status: 400 });
    }

    if (body.id !== undefined && body.id !== id) {
      return NextResponse.json(
        { error: 'Trip id in body does not match path.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: existing, error: fetchError } = await supabase
      .from('trips')
      .select('data')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) {
      return serverErrorResponse('trips:put', fetchError);
    }
    if (!existing) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    const { sort_order: rawSortOrder, ...tripFields } = body;
    const merged: Trip = {
      ...(existing.data as Trip),
      ...tripFields,
      id,
    };

    const trip = sanitizeTripUrls(hydrateTripDefaults(merged, { seed: false }));
    const updatePayload: {
      data: Trip;
      updated_at: string;
      sort_order?: number;
    } = {
      data: trip,
      updated_at: new Date().toISOString(),
    };
    if (
      typeof rawSortOrder === 'number' &&
      Number.isInteger(rawSortOrder)
    ) {
      updatePayload.sort_order = rawSortOrder;
    }

    const { data: updatedRows, error } = await supabase
      .from('trips')
      .update(updatePayload)
      .eq('id', id)
      .select('id');

    if (error) {
      return serverErrorResponse('trips:put', error);
    }
    if (!updatedRows || updatedRows.length === 0) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    return NextResponse.json({ trip });
  } catch (err) {
    return serverErrorResponse('trips:put', err);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const authError = requireAdminToken(request);
  if (authError) return authError;

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Trip id is required.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const { data: deletedRows, error } = await supabase
      .from('trips')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      return serverErrorResponse('trips:delete', error);
    }
    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return serverErrorResponse('trips:delete', err);
  }
}
