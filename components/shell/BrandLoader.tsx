'use client';

import { School } from 'lucide-react';
import { cn } from '@/lib/utils';
import { centerLogoUrl, useShellData } from './useShellData';

/**
 * The center's own mark, held in a glass tile while a light sweeps around it. Shown while a
 * page loads and while the branch switches. Transform and opacity only, so it keeps turning
 * even while the main thread is busy rendering the page behind it.
 */
export function BrandLoader({
  label = 'Yuklanmoqda',
  sub,
  size = 64,
  className,
}: {
  label?: string | null;
  sub?: string | null;
  size?: number;
  className?: string;
}) {
  const { center } = useShellData();
  const logo = centerLogoUrl(center?.logo);
  const ring = size + 22;
  return (
    <div className={cn('flex flex-col items-center text-center', className)} role="status" aria-live="polite">
      <div className="relative grid place-items-center" style={{ width: ring, height: ring }}>
        <span className="brand-loader-glow absolute inset-0 rounded-full" aria-hidden />
        <span className="brand-loader-orbit absolute inset-0 rounded-full" aria-hidden />
        <span
          className="brand-loader-tile relative grid place-items-center overflow-hidden"
          style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
        >
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-full object-cover" />
          ) : (
            <School className="text-white" style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={1.8} />
          )}
        </span>
      </div>
      {label && (
        <p className="mt-5 text-[14px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
          {label}
          <span className="brand-loader-dots" aria-hidden>
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </p>
      )}
      {(sub ?? center?.name) && <p className="mt-1 max-w-[260px] truncate text-[12.5px] text-[var(--muted-foreground)]">{sub ?? center?.name}</p>}
    </div>
  );
}
