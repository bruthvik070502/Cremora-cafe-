'use client';

import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useUIStore } from '@/stores/uiStore';

export function CustomCursor() {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [visible, setVisible] = useState(false);
  const [isTouch, setIsTouch] = useState(true);
  const cursorVariant = useUIStore((s) => s.cursorVariant);
  const cursorLabel = useUIStore((s) => s.cursorLabel);

  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setIsTouch(coarse || reduced);
    if (coarse || reduced) return;

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      setVisible(true);
    };
    const onLeave = () => setVisible(false);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (isTouch || !visible) return null;

  const isExpanded = cursorVariant === 'pointer' || Boolean(cursorLabel);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90]">
      <motion.div
        animate={{
          x: pos.x - 3,
          y: pos.y - 3,
          scale: isExpanded ? 0 : 1,
        }}
        transition={{ type: 'spring', stiffness: 900, damping: 40 }}
        className="fixed h-1.5 w-1.5 rounded-full bg-ink"
      />
      <motion.div
        animate={{
          x: pos.x - (isExpanded ? 24 : 16),
          y: pos.y - (isExpanded ? 24 : 16),
          width: isExpanded ? 48 : 32,
          height: isExpanded ? 48 : 32,
        }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className={`fixed flex items-center justify-center rounded-full border transition-colors ${
          isExpanded
            ? 'border-ink/50 bg-ink/85 text-cream'
            : 'border-ink/25 bg-transparent'
        }`}
      >
        {cursorLabel && (
          <span className="text-[9px] font-medium uppercase tracking-[0.12em]">
            {cursorLabel}
          </span>
        )}
      </motion.div>
    </div>
  );
}
