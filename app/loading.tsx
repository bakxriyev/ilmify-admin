import { BrandLoader } from '@/components/shell/BrandLoader';

/** Between pages: the center's mark while the next route loads. */
export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--ground)] px-6">
      <BrandLoader />
    </div>
  );
}
