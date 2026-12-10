'use client';

import { useEffect, useRef, useState } from 'react';
import { useUIStore } from '@/stores/uiStore';

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export function AmbientBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hidden, setHidden] = useState(false);
  const theme = useUIStore((s) => s.theme);
  const skipAnimations = useUIStore((s) => s.skipAnimations);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || skipAnimations) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const moteCount = cores <= 4 ? 18 : 34;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const motes: DustMote[] = Array.from({ length: moteCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.06 - Math.random() * 0.14,
      alpha: 0.12 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const render = (t: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      const rgb = theme === 'evening' ? '239, 224, 200' : '118, 102, 82';

      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.12;
        m.y += m.vy;
        if (m.y < -10) m.y = height + 10;
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        const twinkle = 0.65 + 0.35 * Math.sin(t * 0.0014 + m.phase);
        ctx.fillStyle = `rgba(${rgb}, ${(m.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [theme, skipAnimations]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${
        hidden || skipAnimations ? 'ambient-paused' : ''
      }`}
    >
      {/* Subtle morphing warm studio gradient mesh */}
      <div
        className="ambient-mesh absolute -inset-[12%] opacity-90"
        style={{
          background:
            theme === 'evening'
              ? 'radial-gradient(circle at 22% 18%, rgba(201,139,75,0.12), transparent 52%), radial-gradient(circle at 78% 72%, rgba(143,168,75,0.08), transparent 55%), linear-gradient(180deg, var(--bg) 0%, var(--bg-2) 100%)'
              : 'radial-gradient(circle at 24% 16%, rgba(255,250,242,0.85), transparent 50%), radial-gradient(circle at 80% 78%, rgba(169,178,138,0.14), transparent 54%), linear-gradient(180deg, var(--bg) 0%, var(--bg-2) 100%)',
        }}
      />

      {/* Dappled sunlit olive-leaf shadow layer A */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="ambient-leaf-a absolute -inset-12 h-[112%] w-[112%] mix-blend-multiply"
        style={{ opacity: 'var(--leaf-opacity)', filter: 'blur(18px)' }}
      >
        <g fill={theme === 'evening' ? '#090706' : '#574D42'}>
          <ellipse cx="210" cy="140" rx="190" ry="52" transform="rotate(-24 210 140)" />
          <ellipse cx="360" cy="230" rx="140" ry="44" transform="rotate(-12 360 230)" />
          <ellipse cx="140" cy="310" rx="160" ry="46" transform="rotate(14 140 310)" />
          <ellipse cx="1180" cy="180" rx="220" ry="56" transform="rotate(26 1180 180)" />
          <ellipse cx="1290" cy="350" rx="170" ry="48" transform="rotate(11 1290 350)" />
          <ellipse cx="1020" cy="90" rx="150" ry="38" transform="rotate(34 1020 90)" />
        </g>
      </svg>

      {/* Dappled leaf shadow layer B (counter-sway for organic sunlight window depth) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="ambient-leaf-b absolute -inset-12 h-[112%] w-[112%] mix-blend-multiply"
        style={{ opacity: 'calc(var(--leaf-opacity) * 0.72)', filter: 'blur(26px)' }}
      >
        <g fill={theme === 'evening' ? '#090706' : '#6B5F52'}>
          <ellipse cx="280" cy="640" rx="210" ry="54" transform="rotate(-18 280 640)" />
          <ellipse cx="1220" cy="690" rx="230" ry="60" transform="rotate(20 1220 690)" />
          <ellipse cx="740" cy="120" rx="170" ry="40" transform="rotate(-8 740 120)" />
        </g>
      </svg>

      {/* Floating dust motes canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
