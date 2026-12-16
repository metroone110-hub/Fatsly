'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';

export function FatslyPreloader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const alreadyShown = sessionStorage.getItem('fatsly_intro_done');
    if (alreadyShown) return;

    const showTimer = window.setTimeout(() => {
      setVisible(true);
    }, 0);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
      sessionStorage.setItem('fatsly_intro_done', '1');
    }, 1150);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center pointer-events-none select-none"
          aria-hidden="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center gap-5"
          >
            <div className="relative w-16 h-16 overflow-hidden rounded-xs bg-[#0A0A0A]">
              <Image
                src="/assets/aistudio/IMG_3140_d965a6b5.png"
                alt="FATSLY"
                fill
                priority
                sizes="64px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>

            <div className="w-28 h-[2px] bg-neutral-200 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full bg-[#0A0A0A]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
