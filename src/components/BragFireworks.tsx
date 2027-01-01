"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#ff5fa2", "#ffd76a", "#5ee7ff", "#b98cff", "#7dffb0", "#ff8a4c"];
// [터지는 시각(ms), 가로 위치, 세로 위치] — 가운데 글씨를 피해 둘레에서 터집니다.
const BURSTS = [
  [80, 0.18, 0.28],
  [350, 0.82, 0.24],
  [800, 0.5, 0.14],
  [1300, 0.1, 0.62],
  [1600, 0.9, 0.6],
  [2100, 0.3, 0.16],
  [2400, 0.72, 0.18],
] as const;

type Particle = { x: number; y: number; vx: number; vy: number; life: number; decay: number; color: string; size: number };

/** 글씨 주변에서 터지는 폭죽과 글씨 위의 반짝이. 배경은 투명하게 유지합니다. */
export function BragFireworks() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);

    const particles: Particle[] = [];
    const reach = Math.min(w, 760) / 760;
    const start = performance.now();
    let next = 0;
    let frame = 0;

    const burst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 70; i++) {
        const angle = (Math.PI * 2 * i) / 70 + Math.random() * 0.2;
        const speed = (1.2 + Math.random() * 3.2) * (0.55 + reach * 0.45);
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, decay: 0.012 + Math.random() * 0.012, color, size: 1.2 + Math.random() * 1.4 });
      }
    };

    const tick = (now: number) => {
      const t = now - start;
      while (next < BURSTS.length && t >= BURSTS[next][0]) {
        const [, x, y] = BURSTS[next];
        burst(x * w, y * h, COLORS[next % COLORS.length]);
        next++;
      }
      // 이전 프레임을 옅게 지워 불꽃 꼬리를 남깁니다.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.035;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      // 스파클라처럼 글씨 둘레에서 튀는 금색 반짝이
      ctx.strokeStyle = "#ffe9a8";
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const x = w / 2 + (Math.random() - 0.5) * Math.min(w * 0.85, 560);
        const y = h / 2 + (Math.random() - 0.5) * 130;
        const r = 2 + Math.random() * 6;
        ctx.globalAlpha = 0.5 + Math.random() * 0.5;
        ctx.beginPath();
        ctx.moveTo(x - r, y);
        ctx.lineTo(x + r, y);
        ctx.moveTo(x, y - r);
        ctx.lineTo(x, y + r);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}
