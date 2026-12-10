'use client';

import { motion } from 'framer-motion';
import React, { useRef, useState } from 'react';
import { soundEngine } from '@/lib/sound';
import { useUIStore } from '@/stores/uiStore';

/* ---------------- MAGNETIC BUTTON ---------------- */
interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  cursorLabel?: string;
}

export function MagneticButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  cursorLabel,
  className = '',
  children,
  onClick,
  disabled,
  ...rest
}: MagneticButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);
  const setCursor = useUIStore((s) => s.setCursor);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / rect.width) * 10;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / rect.height) * 8;
    setOffset({ x: dx, y: dy });
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top, key: Date.now() });
    }
    soundEngine.play('click');
    onClick?.(e);
  };

  const sizeClasses = {
    sm: 'px-4 py-2 text-xs',
    md: 'px-6 py-3 text-xs tracking-[0.08em]',
    lg: 'px-8 py-4 text-sm tracking-[0.06em]',
  }[size];

  const variantClasses = {
    primary:
      'btn-shine border border-[var(--btn-border)] bg-[var(--btn-bg)] text-[var(--btn-text)] hover:bg-[var(--btn-hover)]',
    secondary:
      'border border-[var(--hairline)] bg-[var(--surface-strong)] text-ink hover:bg-[var(--btn-bg)] hover:text-[var(--btn-text)]',
    ghost: 'text-ink hover:bg-ink/10',
  }[variant];

  return (
    <motion.button
      ref={btnRef}
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      onMouseMove={handleMove}
      onMouseEnter={() => setCursor('pointer', cursorLabel ?? '')}
      onMouseLeave={() => {
        setOffset({ x: 0, y: 0 });
        setCursor('default', '');
      }}
      onClick={handleClick}
      animate={{ x: offset.x, y: offset.y }}
      whileTap={{ scale: 0.965 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pistachio disabled:cursor-not-allowed disabled:opacity-45 ${sizeClasses} ${variantClasses} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {ripple && (
        <motion.span
          key={ripple.key}
          initial={{ scale: 0, opacity: 0.35 }}
          animate={{ scale: 4.5, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          style={{ left: ripple.x, top: ripple.y }}
          className="pointer-events-none absolute h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cream/40"
        />
      )}
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          <span>Working…</span>
        </span>
      ) : (
        children
      )}
    </motion.button>
  );
}

/* ---------------- OPTION CHIP ---------------- */
interface OptionChipProps {
  label: string;
  sublabel?: string;
  priceText?: string;
  swatchColor: string;
  selected: boolean;
  disabled?: boolean;
  soldOut?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onPreviewStart?: () => void;
  onPreviewEnd?: () => void;
}

export function OptionChip({
  label,
  sublabel,
  priceText,
  swatchColor,
  selected,
  disabled,
  soldOut,
  onClick,
  onPreviewStart,
  onPreviewEnd,
}: OptionChipProps) {
  const longPressTimer = useRef<number | null>(null);
  const setCursor = useUIStore((s) => s.setCursor);

  return (
    <motion.button
      type="button"
      disabled={disabled || soldOut}
      aria-pressed={selected}
      whileHover={disabled || soldOut ? undefined : { y: -2 }}
      whileTap={disabled || soldOut ? undefined : { scale: 0.97 }}
      onClick={(e) => {
        soundEngine.play('click');
        onClick(e);
      }}
      onMouseEnter={() => {
        if (!soldOut) {
          setCursor('pointer', 'Preview');
          onPreviewStart?.();
        }
      }}
      onMouseLeave={() => {
        setCursor('default', '');
        onPreviewEnd?.();
      }}
      onFocus={() => {
        if (!soldOut) onPreviewStart?.();
      }}
      onBlur={() => onPreviewEnd?.()}
      onTouchStart={() => {
        if (soldOut) return;
        longPressTimer.current = window.setTimeout(() => {
          onPreviewStart?.();
        }, 320);
      }}
      onTouchEnd={() => {
        if (longPressTimer.current) {
          window.clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }
        onPreviewEnd?.();
      }}
      className={`group relative flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pistachio ${
        soldOut
          ? 'cursor-not-allowed border-[var(--hairline)] bg-bg/40 opacity-50 line-through'
          : selected
            ? 'border-ink bg-[var(--surface-strong)] shadow-[0_8px_24px_rgba(143,168,75,0.16)] ring-1 ring-ink/10'
            : 'border-[var(--hairline)] bg-[var(--surface)] hover:border-ink/35 hover:bg-[var(--surface-strong)]'
      }`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className="h-5 w-5 shrink-0 rounded-full border border-ink/15 shadow-inner"
          style={{ backgroundColor: swatchColor }}
        />
        <span className="min-w-0">
          <span className="block truncate text-xs font-medium text-ink">{label}</span>
          {sublabel && (
            <span className="block truncate text-[10px] text-muted">{sublabel}</span>
          )}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2">
        <span className="tabular-nums text-[11px] font-medium text-muted">
          {soldOut ? 'Sold out' : priceText}
        </span>
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
            selected ? 'border-ink bg-ink text-cream' : 'border-[var(--hairline)]'
          }`}
        >
          {selected && (
            <svg viewBox="0 0 14 14" className="h-2.5 w-2.5" fill="none">
              <motion.path
                d="M2.5 7.2L5.5 10.2L11.5 3.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1"
                initial={{ strokeDashoffset: 1 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.25 }}
              />
            </svg>
          )}
        </span>
      </span>
    </motion.button>
  );
}

/* ---------------- 3D TILT CARD ---------------- */
interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  showSteam?: boolean;
}

export function TiltCard({ children, className = '', showSteam = false }: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 7,
      gx: px * 100,
      gy: py * 100,
    });
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
      animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      style={{ transformPerspective: 900 }}
      className={`relative overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] shadow-[var(--shadow-soft)] backdrop-blur-md ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 transition-opacity"
        style={{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28), transparent 55%)`,
        }}
      />
      {showSteam && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-4 flex -translate-x-1/2 gap-3"
        >
          <span className="animate-steam-1 h-8 w-2 rounded-full bg-cream/60 blur-sm" />
          <span className="animate-steam-2 h-10 w-2 rounded-full bg-cream/50 blur-sm" />
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

/* ---------------- SPRING TOGGLE ---------------- */
interface SpringToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}

export function SpringToggle({ checked, onChange, label }: SpringToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        soundEngine.play('click');
        onChange(!checked);
      }}
      className="inline-flex items-center gap-2.5 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pistachio"
    >
      <span
        className={`relative flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors ${
          checked
            ? 'border-ink bg-ink'
            : 'border-[var(--hairline)] bg-bg-2'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 30 }}
          className={`h-4 w-4 rounded-full shadow-sm ${
            checked ? 'ml-auto bg-cream' : 'bg-ink/70'
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

/* ---------------- FLOATING INPUT ---------------- */
interface FloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  valid?: boolean;
}

export const FloatingInput = React.forwardRef<HTMLInputElement, FloatingInputProps>(
  function FloatingInput({ label, error, valid, className = '', id, ...rest }, ref) {
    const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, '-')}`;
    return (
      <div className={`relative pt-4 ${error ? 'animate-error-shake' : ''}`}>
        <input
          ref={ref}
          id={inputId}
          placeholder=" "
          className={`peer w-full border-b bg-transparent pb-2 pt-1 text-sm text-ink outline-none transition-colors ${
            error
              ? 'border-red-500'
              : valid
                ? 'border-pistachio'
                : 'border-[var(--hairline)] focus:border-ink'
          } ${className}`}
          {...rest}
        />
        <label
          htmlFor={inputId}
          className="pointer-events-none absolute left-0 top-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted transition-all peer-placeholder-shown:top-5 peer-placeholder-shown:text-xs peer-placeholder-shown:normal-case peer-placeholder-shown:tracking-normal peer-focus:top-1 peer-focus:text-[10px] peer-focus:uppercase peer-focus:tracking-[0.14em] peer-focus:text-ink"
        >
          {label}
        </label>
        <span className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-0 bg-ink transition-all duration-300 peer-focus:w-full" />
        {valid && !error && (
          <span className="absolute right-0 top-5 text-xs text-pistachio" aria-hidden="true">
            ✓
          </span>
        )}
        {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
      </div>
    );
  },
);
