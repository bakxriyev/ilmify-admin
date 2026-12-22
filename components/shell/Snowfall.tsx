'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { AnimatePresence, motion } from 'framer-motion';
import { useSnow } from '@/lib/snow';

// Pages without the admin shell (sign-in, public forms, receipts) have no switch, so no snow either.
const BARE = ['/login', '/ariza', '/verify', '/super-admin'];

interface Flake {
  x: number; y: number;
  depth: number; // 0 far … 1 near: sets size, speed and opacity together
  size: number; speed: number; alpha: number;
  sway: number; swayRate: number; phase: number;
}

const SPRITE = 48; // px, the soft white flake every one is stamped from
const BODY = 13; // its radius inside the sprite, the rest is room for the shadow

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A soft white flake. On a light page only its shadow sets it apart from the paper. */
function drawFlake(dark: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE;
  const g = c.getContext('2d')!;
  g.translate(SPRITE / 2, SPRITE / 2);
  g.shadowColor = dark ? 'rgba(200,222,255,0.7)' : 'rgba(58,92,146,0.85)';
  g.shadowBlur = 10;
  g.shadowOffsetY = dark ? 0 : 3; // lit from above, so it reads as a flake and not a ring
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, BODY, 0, Math.PI * 2);
  g.fill();
  return c;
}

// Small on purpose: people read tables under this snow.
function flake(w: number, h: number): Flake {
  const depth = Math.random() ** 1.6; // most of the snow is far away
  return {
    x: rand(0, w),
    y: rand(-20, h),
    depth,
    size: 2.2 + depth * 4 + rand(0, 0.6), // diameter
    speed: 20 + depth * 32 + rand(-3, 3),
    alpha: 0.65 + depth * 0.3,
    sway: rand(5, 16) * (0.4 + depth),
    swayRate: rand(0.35, 0.9),
    phase: rand(0, Math.PI * 2),
  };
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const art = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    art.current = drawFlake(resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];

    const fit = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      if (nw === w && nh === h) return;
      // Keep the snow where it is; a phone's address bar resizes the page all the time.
      flakes.forEach((f) => { if (w) f.x *= nw / w; });
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const want = Math.round(Math.min(260, Math.max(60, (w * h) / 5000)));
      while (flakes.length < want) flakes.push(flake(w, h));
      flakes.length = want;
    };
    fit();

    // An open dialog blurs everything behind it; still snow there keeps typing in it smooth.
    let held = false;
    const watch = new MutationObserver(() => {
      held = !!document.querySelector('body > .fixed.inset-0[data-state="open"]');
    });
    watch.observe(document.body, { childList: true });

    let frame = 0;
    let last = performance.now();
    let t = rand(0, 100);
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (held || !art.current) return;
      t += dt;
      // Slow gusts that never quite repeat.
      const wind = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.31 + 1.7) * 9 + Math.sin(t * 0.83) * 3;

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingQuality = 'high';
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.x += (wind * (0.35 + f.depth) + Math.cos(t * f.swayRate + f.phase) * f.sway) * dt;
        if (f.y > h + 12) {
          f.y = -12;
          f.x = rand(0, w);
        }
        if (f.x > w + 12) f.x = -12;
        else if (f.x < -12) f.x = w + 12;

        const box = (f.size * SPRITE) / (BODY * 2);
        g.globalAlpha = f.alpha;
        g.drawImage(art.current, f.x - box / 2, f.y - box / 2, box, box);
      }
    };
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
      watch.disconnect();
    };
  }, []);

  return (
    <motion.canvas
      ref={ref}
      aria-hidden
      data-snow
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      // Over the page and its bars, under menus and dialogs (z-50).
      className="pointer-events-none fixed inset-0 z-[45] h-full w-full print:hidden"
    />
  );
}

/** Mounted once for the whole app, so the snow keeps falling from page to page. */
export default function Snowfall() {
  const pathname = usePathname();
  const on = useSnow();
  const shell = pathname !== '/' && !BARE.some((p) => pathname === p || pathname.startsWith(p + '/'));
  return <AnimatePresence>{on && shell && <Snow key="snow" />}</AnimatePresence>;
}
