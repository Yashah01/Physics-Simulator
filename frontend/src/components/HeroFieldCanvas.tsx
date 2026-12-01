import React, { useEffect, useRef } from 'react';
import { useLabTheme } from '../context/ThemeContext';

interface HeroFieldCanvasProps {
  /** Stops animation frame execution immediately when true to conserve GPU/CPU cycles. */
  paused?: boolean;
}

interface FieldNode {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  freq: number;
  amp: number;
  radius: number;
  hueIndex: number;
}

/**
 * Compute node budget constrained by viewport width and hardware concurrency.
 */
function resolveNodeCount(width: number): number {
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
  if (width < 768 || cores <= 4) {
    return 28;
  }
  return 60;
}

/**
 * Initialize an evenly distributed harmonic lattice of pendulum-field nodes.
 */
function buildConstellation(width: number, height: number, count: number): FieldNode[] {
  const aspect = Math.max(0.6, width / Math.max(1, height));
  const cols = Math.max(4, Math.round(Math.sqrt(count * aspect)));
  const rows = Math.max(3, Math.ceil(count / cols));
  const cellW = width / cols;
  const cellH = height / rows;
  const nodes: FieldNode[] = [];

  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const jitterX = (((i * 73) % 100) / 100 - 0.5) * cellW * 0.58;
    const jitterY = (((i * 137) % 100) / 100 - 0.5) * cellH * 0.58;
    const baseX = Math.max(24, Math.min(width - 24, (col + 0.5) * cellW + jitterX));
    const baseY = Math.max(24, Math.min(height - 24, (row + 0.5) * cellH + jitterY));

    nodes.push({
      baseX,
      baseY,
      x: baseX,
      y: baseY,
      vx: 0,
      vy: 0,
      phase: (i * 0.67) % (Math.PI * 2),
      freq: 0.75 + (i % 5) * 0.14,
      amp: 6 + (i % 4) * 3.5,
      radius: i % 5 === 0 ? 3.2 : 2.1,
      hueIndex: i % 3,
    });
  }

  return nodes;
}

/**
 * Lightweight 60fps HTML5 Canvas field-line & pendulum-node constellation.
 * Responds to pointer/touch inverse-square forces and synchronizes with QuantumLab Dark/Light mode.
 */
export const HeroFieldCanvas: React.FC<HeroFieldCanvasProps> = ({ paused = false }) => {
  const { isLight } = useLabTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(isLight);
  const redrawRef = useRef<(() => void) | null>(null);
  themeRef.current = isLight;

  useEffect(() => {
    redrawRef.current?.();
  }, [isLight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paused) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes = buildConstellation(width, height, resolveNodeCount(width));
    let linkDistSq = (width < 768 ? 145 : 195) ** 2;

    const pointer = {
      x: width * 0.5,
      y: height * 0.42,
      active: false,
      pulse: 0,
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nodes = buildConstellation(width, height, resolveNodeCount(width));
      linkDistSq = (width < 768 ? 145 : 195) ** 2;
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.pulse = 1;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointer.x = t.clientX;
      pointer.y = t.clientY;
      pointer.active = true;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      const light = themeRef.current;
      const scrollRatio = Math.min(0.65, window.scrollY / Math.max(600, height * 1.4));
      const parallaxY = -(window.scrollY * 0.14);

      // Theme background
      ctx.fillStyle = light ? '#F8FAFC' : '#070B14';
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric radial gradient centered around active field focus
      const gradX = pointer.active ? pointer.x : width * 0.52;
      const gradY = (pointer.active ? pointer.y : height * 0.36) + parallaxY * 0.25;
      const bgGlow = ctx.createRadialGradient(
        gradX,
        gradY,
        20,
        gradX,
        gradY,
        Math.max(width, height) * 0.62,
      );
      if (light) {
        bgGlow.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
        bgGlow.addColorStop(0.55, 'rgba(99, 102, 241, 0.05)');
        bgGlow.addColorStop(1, 'rgba(248, 250, 252, 0)');
      } else {
        bgGlow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        bgGlow.addColorStop(0.5, 'rgba(99, 102, 241, 0.08)');
        bgGlow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      }
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // Precision faint metric coordinate grid
      const gridSize = width < 768 ? 52 : 64;
      ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.045)' : 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const offsetY = parallaxY % gridSize;
      for (let gx = 0; gx < width; gx += gridSize) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = offsetY; gy < height; gy += gridSize) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      pointer.pulse *= 0.92;
      const layerAlpha = Math.max(0.28, 1 - scrollRatio);

      // Advance spring-pendulum physics
      if (!prefersReducedMotion) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const restX = n.baseX + Math.sin(elapsed * n.freq + n.phase) * n.amp;
          const restY =
            n.baseY + Math.cos(elapsed * n.freq * 0.85 + n.phase) * (n.amp * 0.72) + parallaxY;

          // Harmonic restoring spring force
          let fx = (restX - n.x) * 0.055;
          let fy = (restY - n.y) * 0.055;

          // Inverse-square cursor attraction (or click radial pulse repulsion)
          if (pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const r2 = dx * dx + dy * dy + 1800;
            if (r2 < 95000) {
              const strength = pointer.pulse > 0.15 ? -2600 * pointer.pulse : 1450;
              const f = strength / r2;
              fx += dx * f;
              fy += dy * f;
            }
          }

          n.vx = (n.vx + fx) * 0.84;
          n.vy = (n.vy + fy) * 0.84;
          n.x += n.vx;
          n.y += n.vy;
        }
      }

      // Draw spring constraints and equipotential connection lines
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > linkDistSq) continue;

          const falloff = 1 - distSq / linkDistSq;
          let boost = 0;
          if (pointer.active) {
            const midX = (a.x + b.x) * 0.5;
            const midY = (a.y + b.y) * 0.5;
            const pDistSq = (pointer.x - midX) ** 2 + (pointer.y - midY) ** 2;
            if (pDistSq < 50000) {
              boost = (1 - pDistSq / 50000) * 0.35;
            }
          }

          const alpha = Math.min(0.65, (falloff * 0.24 + boost) * layerAlpha);
          ctx.strokeStyle = light
            ? `rgba(0, 102, 255, ${alpha.toFixed(3)})`
            : `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Draw pendulum nodes & luminescence halos
      const darkPalette = ['#38BDF8', '#818CF8', '#00E5FF'];
      const lightPalette = ['#0066FF', '#4F46E5', '#0284C7'];

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const color = light ? lightPalette[n.hueIndex] : darkPalette[n.hueIndex];

        ctx.globalAlpha = 0.24 * layerAlpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 2.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.88 * layerAlpha;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      drawFrame(now);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    redrawRef.current = () => drawFrame(performance.now());
    drawFrame(startTime);
    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      redrawRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
};
