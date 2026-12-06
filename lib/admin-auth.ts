import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

const MAX_TOKEN_LENGTH = 256;

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Mã chỉnh sửa không hợp lệ.' },
    { status: 401 }
  );
}

/**
 * Validates `x-admin-token` against server-only `ADMIN_TOKEN`.
 * - Returns 500 if `ADMIN_TOKEN` is missing/empty on the server.
 * - Returns 401 if header is missing, empty, > 256 chars, or mismatches.
 * - Returns null when authorized.
 */
export function requireAdminToken(request: NextRequest): NextResponse | null {
  if (typeof window !== 'undefined') {
    throw new Error('requireAdminToken must only run on the server.');
  }

  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length === 0) {
    console.error('[admin-auth] ADMIN_TOKEN chưa được cấu hình');
    return NextResponse.json(
      { error: 'Máy chủ chưa cấu hình mã chỉnh sửa.' },
      { status: 500 }
    );
  }

  const provided = request.headers.get('x-admin-token');
  if (!provided || provided.length === 0 || provided.length > MAX_TOKEN_LENGTH) {
    return unauthorizedResponse();
  }

  const expectedHash = sha256Buffer(expected);
  const providedHash = sha256Buffer(provided);
  if (!timingSafeEqual(expectedHash, providedHash)) {
    return unauthorizedResponse();
  }

  return null;
}
