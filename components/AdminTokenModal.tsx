'use client';

import { useEffect, useRef, useState } from 'react';
import {
  registerTokenPrompter,
  setAdminToken,
} from '@/lib/admin-token-client';
import { useDialogA11y } from '@/lib/use-dialog-a11y';

export default function AdminTokenModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const resolverRef = useRef<((val: string | null) => void) | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogProps = useDialogA11y();

  useEffect(() => {
    let focusTimer: ReturnType<typeof setTimeout> | null = null;
    const unregister = registerTokenPrompter((msg) => {
      return new Promise<string | null>((resolve) => {
        resolverRef.current = resolve;
        setTokenInput('');
        setErrorMsg(msg || null);
        setIsOpen(true);
        if (focusTimer) clearTimeout(focusTimer);
        focusTimer = setTimeout(() => inputRef.current?.focus(), 60);
      });
    });
    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      unregister();
    };
  }, []);

  function handleCancel() {
    setIsOpen(false);
    setErrorMsg(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;
    setAdminToken(trimmed);
    setIsOpen(false);
    setErrorMsg(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(trimmed);
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCancel();
      }}
    >
      <div
        {...dialogProps}
        className="modal-enter relative w-full max-w-md rounded-2xl bg-matte-900 border border-sport-orange/40 shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sport-orange/20 text-sport-orange flex items-center justify-center shrink-0">
              <i className="fa-solid fa-key text-base" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Nhập Mã Chỉnh Sửa
              </h2>
              <p className="text-xs text-gray-400">
                Chỉ lưu tạm trong phiên hiện tại (đóng tab sẽ tự xóa).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="text-gray-400 hover:text-white"
            aria-label="Đóng"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300 font-semibold flex items-center gap-2">
            <i className="fa-solid fa-circle-exclamation text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-token-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5"
            >
              Mã chỉnh sửa (Admin Token)
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="admin-token-input"
                type={showToken ? 'text' : 'password'}
                required
                maxLength={256}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Dán mã chỉnh sửa để tiếp tục..."
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-matte-850 border border-white/15 text-sm font-mono text-white placeholder-gray-500 focus:outline-none focus:border-sport-orange"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
                title={showToken ? 'Ẩn mã' : 'Hiện mã'}
              >
                <i
                  className={`fa-solid ${showToken ? 'fa-eye-slash' : 'fa-eye'}`}
                />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-xl bg-matte-800 hover:bg-matte-700 text-gray-300 text-xs sm:text-sm font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-sport-orange to-orange-600 hover:from-sport-orangeHover hover:to-orange-500 text-white text-xs sm:text-sm font-extrabold shadow-glow-orange"
            >
              Xác nhận
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
