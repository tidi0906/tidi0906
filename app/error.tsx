'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[app-error]', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-matte-950 text-gray-100">
      <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-matte-900 p-6 text-center shadow-2xl space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 text-rose-400 flex items-center justify-center text-xl">
          <i className="fa-solid fa-triangle-exclamation" />
        </div>
        <h2 className="text-lg font-extrabold text-white">
          Đã có lỗi không mong muốn
        </h2>
        <p className="text-xs text-gray-400 break-words">
          {error.message || 'Trang gặp sự cố khi hiển thị dữ liệu.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl bg-sport-orange hover:bg-sport-orangeHover text-white text-xs font-bold transition-colors"
          >
            Thử lại
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-matte-800 hover:bg-matte-700 text-gray-200 text-xs font-semibold transition-colors"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
