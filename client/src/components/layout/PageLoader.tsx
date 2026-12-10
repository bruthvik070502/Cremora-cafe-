'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

export function PageLoader() {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const alreadySeen = sessionStorage.getItem('cremora_intro_seen');
    if (alreadySeen) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('cremora_intro_seen', '1');
      setShow(false);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ clipPath: 'inset(0 0 0 0)' }}
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg"
        >
          <div className="relative h-24 w-16 overflow-hidden rounded-b-2xl border border-ink/25 bg-cream/30">
            <motion.div
              initial={{ height: '0%' }}
              animate={{ height: '78%' }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-espresso via-pistachio/80 to-cream"
            />
          </div>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 }}
            className="mt-5 font-serif text-3xl font-light italic tracking-wide text-ink"
          >
            Cremora
          </motion.p>
          <span className="mt-1 text-[10px] uppercase tracking-[0.26em] text-muted">
            Specialty Roastery
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
