import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

const MAX_TOKEN_LENGTH = 256;

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Verifies the `x-admin-token` request header against server-only `ADMIN_TOKEN`.
 * Fail-closed: returns false whenever `ADMIN_TOKEN` is missing/empty,
 * header is missing/empty, exceeds 256 chars, or does not match.
 */
export function verifyAdminToken(request: NextRequest): boolean {
  if (typeof window !== 'undefined') {
    throw new Error('verifyAdminToken must only run on the server.');
  }

  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length === 0) {
    return false;
  }

  const provided = request.headers.get('x-admin-token');
  if (!provided || provided.length === 0 || provided.length > MAX_TOKEN_LENGTH) {
    return false;
  }

  const expectedHash = sha256Buffer(expected);
  const providedHash = sha256Buffer(provided);
  return timingSafeEqual(expectedHash, providedHash);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Mã chỉnh sửa không hợp lệ.' },
    { status: 401 }
  );
}
