'use client';

import { useEffect, useRef } from 'react';
import type { ActionType } from '@/types/cremora';

export interface ParticleBurstEvent {
  id: number;
  actionType: ActionType;
  colors: string[];
  count: number;
  targetY: number; // 0..560 normalized vessel viewBox Y
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotation: number;
  vRot: number;
  shape: 'dot' | 'crumb' | 'spark' | 'ring';
  bounceY: number;
}

interface ParticleCanvasProps {
  burst: ParticleBurstEvent | null;
  disabled?: boolean;
  onFpsSample?: (fps: number) => void;
}

export function ParticleCanvas({ burst, disabled = false, onFpsSample }: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    if (!burst || disabled) return;

    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const scale = cores <= 4 ? 0.45 : cores <= 6 ? 0.72 : 1;
    const count = Math.max(8, Math.round(burst.count * scale));
    const palette = burst.colors.length > 0 ? burst.colors : ['#8FA84B', '#4A2918'];

    const spawned: Particle[] = [];
    const targetY = burst.targetY;

    if (burst.actionType === 'sift') {
      for (let i = 0; i < count; i++) {
        spawned.push({
          x: 155 + Math.random() * 110,
          y: 78 + Math.random() * 48,
          vx: (Math.random() - 0.5) * 0.65,
          vy: 1.15 + Math.random() * 1.4,
          size: 1.2 + Math.random() * 2.2,
          color: palette[i % palette.length]!,
          alpha: 0.78,
          life: 0,
          maxLife: 58 + Math.random() * 34,
          gravity: 0.018,
          rotation: 0,
          vRot: 0,
          shape: 'dot',
          bounceY: targetY,
        });
      }
    } else if (burst.actionType === 'sprinkle') {
      for (let i = 0; i < count; i++) {
        spawned.push({
          x: 162 + Math.random() * 96,
          y: 70 + Math.random() * 55,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 1.8 + Math.random() * 2.1,
          size: 2.2 + Math.random() * 3.1,
          color: palette[i % palette.length]!,
          alpha: 0.96,
          life: 0,
          maxLife: 62 + Math.random() * 32,
          gravity: 0.12,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.18,
          shape: 'crumb',
          bounceY: targetY,
        });
      }
    } else if (burst.actionType === 'torch') {
      for (let i = 0; i < count; i++) {
        spawned.push({
          x: 145 + Math.random() * 130,
          y: targetY + (Math.random() - 0.5) * 28,
          vx: (Math.random() - 0.5) * 1.8,
          vy: -1.4 - Math.random() * 1.8,
          size: 1.6 + Math.random() * 2.6,
          color: i % 2 === 0 ? '#F2B861' : '#D97B24',
          alpha: 0.92,
          life: 0,
          maxLife: 38 + Math.random() * 22,
          gravity: -0.02,
          rotation: 0,
          vRot: 0,
          shape: 'spark',
          bounceY: 560,
        });
      }
    } else {
      // Splash droplets + landing ripple ring for pour / drop / drizzle / squeeze
      spawned.push({
        x: 210,
        y: targetY,
        vx: 0,
        vy: 0,
        size: 10,
        color: palette[0]!,
        alpha: 0.55,
        life: 0,
        maxLife: 32,
        gravity: 0,
        rotation: 0,
        vRot: 0,
        shape: 'ring',
        bounceY: targetY,
      });

      const dropCount = Math.min(26, count);
      for (let i = 0; i < dropCount; i++) {
        const angle = -Math.PI + Math.random() * Math.PI;
        const speed = 1.4 + Math.random() * 2.8;
        spawned.push({
          x: 210 + (Math.random() - 0.5) * 24,
          y: targetY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.1,
          size: 1.8 + Math.random() * 2.4,
          color: palette[i % palette.length]!,
          alpha: 0.85,
          life: 0,
          maxLife: 34 + Math.random() * 16,
          gravity: 0.16,
          rotation: 0,
          vRot: 0,
          shape: 'dot',
          bounceY: targetY + 12,
        });
      }
    }

    particlesRef.current = [...particlesRef.current.slice(-220), ...spawned];
  }, [burst, disabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();

    const tick = (now: number) => {
      frames += 1;
      if (now - lastSample >= 500) {
        onFpsSample?.(Math.round((frames * 1000) / (now - lastSample)));
        frames = 0;
        lastSample = now;
      }

      if (document.hidden || disabled) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      ctx.clearRect(0, 0, 420, 560);
      const next: Particle[] = [];

      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;

        const progress = p.life / p.maxLife;
        const fade = p.alpha * (1 - progress * progress);

        if (p.shape === 'ring') {
          ctx.save();
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = fade;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size + progress * 44, (p.size + progress * 44) * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          next.push(p);
          continue;
        }

        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rotation += p.vRot;

        if (p.y >= p.bounceY && p.vy > 0) {
          p.y = p.bounceY;
          p.vy *= p.shape === 'crumb' ? -0.28 : -0.05;
          p.vx *= 0.6;
        }

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.shape === 'crumb') {
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.72);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        next.push(p);
      }

      particlesRef.current = next;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [disabled, onFpsSample]);

  return (
    <canvas
      ref={canvasRef}
      width={420}
      height={560}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
    />
  );
}
