import { NextRequest, NextResponse } from 'next/server';
import { unauthorizedResponse, verifyAdminToken } from '@/lib/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { hydrateTripDefaults } from '@/lib/default-data';
import { sanitizeTripUrls } from '@/lib/url-safety';
import type { Trip } from '@/lib/types';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
  if (!verifyAdminToken(request)) {
    return unauthorizedResponse();
  }

  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Trip id is required.' }, { status: 400 });
    }

    const body = (await request.json()) as Partial<Trip>;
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
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    const merged: Trip = {
      ...(existing.data as Trip),
      ...body,
      id,
    };

    const trip = sanitizeTripUrls(hydrateTripDefaults(merged, { seed: false }));

    const { data: updatedRows, error } = await supabase
      .from('trips')
      .update({
        data: trip,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!updatedRows || updatedRows.length === 0) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    return NextResponse.json({ trip });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!verifyAdminToken(request)) {
    return unauthorizedResponse();
  }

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
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
