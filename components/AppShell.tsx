'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import {
  clearAdminToken,
  getAdminToken,
  subscribeTokenState,
} from '@/lib/admin-token-client';
import AdminTokenModal from './AdminTokenModal';

interface AppShellProps {
  children: ReactNode;
  syncStatus?: 'idle' | 'saving' | 'error';
  errorMessage?: string | null;
  onRetry?: () => void;
  onResetDemoData?: () => void;
}

export default function AppShell({
  children,
  syncStatus = 'idle',
  errorMessage = null,
  onRetry,
}: AppShellProps) {
  const pathname = usePathname();
  const isReviewRoute = pathname.startsWith('/review-xe');
  const isTravelRoute = !isReviewRoute;
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    setHasToken(Boolean(getAdminToken()));
    return subscribeTokenState(setHasToken);
  }, []);

  return (
    <>
      {/* TOP NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-matte-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sport-orange to-orange-600 flex items-center justify-center shadow-glow-orange">
              <i className="fa-solid fa-gauge-high text-white text-sm sm:text-lg" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-xl font-extrabold tracking-tight text-white">
                Tidi<span className="text-sport-orange">09</span>
                <span className="text-sport-cyanBright">06</span>
              </span>
              {syncStatus === 'saving' && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sport-cyan/15 border border-sport-cyan/30 text-[10px] font-bold text-sport-cyanBright">
                  <i className="fa-solid fa-spinner fa-spin" />
                  Đang lưu...
                </span>
              )}
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {/* Navigation Tabs (Real URL Links) */}
            <nav
              className="flex items-center bg-matte-900/90 p-1 sm:p-1.5 rounded-xl border border-white/10"
              aria-label="Main Navigation"
            >
              <Link
                href="/"
                className={
                  isTravelRoute
                    ? 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 bg-gradient-to-r from-sport-orange to-orange-600 text-white shadow-glow-orange'
                    : 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 text-gray-400 hover:text-white'
                }
              >
                <i className="fa-solid fa-route" />
                <span>Kế Hoạch Đi Chơi</span>
              </Link>
              <Link
                href="/review-xe"
                className={
                  isReviewRoute
                    ? 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 bg-gradient-to-r from-sport-cyan to-cyan-600 text-matte-950 shadow-glow-cyan'
                    : 'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold whitespace-nowrap transition-all duration-200 text-gray-400 hover:text-white'
                }
              >
                <i className="fa-solid fa-car-side" />
                <span>Review Xe</span>
              </Link>
            </nav>

            {hasToken && (
              <button
                type="button"
                onClick={clearAdminToken}
                title="Xoá mã chỉnh sửa khỏi phiên làm việc hiện tại"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-matte-850 hover:bg-rose-500/20 text-amber-300 hover:text-rose-300 border border-amber-500/30 hover:border-rose-500/40 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors"
              >
                <i className="fa-solid fa-lock" />
                <span className="hidden sm:inline">Khoá</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-10">
        {errorMessage && (
          <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <div className="flex items-start gap-2.5">
              <i className="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold">Lỗi đồng bộ dữ liệu Supabase:</p>
                <p className="text-rose-300/90 mt-0.5">{errorMessage}</p>
              </div>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold shrink-0 w-fit"
              >
                Thử lại
              </button>
            )}
          </div>
        )}

        {children}
      </main>

      {/* FOOTER (Reset button hidden in production) */}
      <footer className="border-t border-white/10 bg-matte-950/90 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <p>
            <span className="text-gray-300 font-semibold">Tidi0906</span> — Không
            gian chia sẻ kế hoạch chuyến đi &amp; đánh giá xe (Supabase
            PostgreSQL).
          </p>
        </div>
      </footer>

      <AdminTokenModal />
    </>
  );
}
