import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

export type ParsedBodyResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/**
 * Reads and parses a JSON request body while enforcing a strict byte limit.
 */
export async function parseJsonBodyWithLimit<T>(
  request: NextRequest,
  maxBytes = DEFAULT_MAX_BODY_BYTES
): Promise<ParsedBodyResult<T>> {
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Dữ liệu gửi lên vượt quá giới hạn cho phép.' },
          { status: 413 }
        ),
      };
    }
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Dữ liệu gửi lên vượt quá giới hạn cho phép.' },
        { status: 413 }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Payload JSON không hợp lệ.' },
        { status: 400 }
      ),
    };
  }
}

/**
 * Logs full error details on the server and returns a generic 500 message to clients.
 */
export function serverErrorResponse(
  context: string,
  err: unknown
): NextResponse {
  console.error(`[${context}]`, err);
  return NextResponse.json(
    { error: 'Lỗi máy chủ nội bộ.' },
    { status: 500 }
  );
}
