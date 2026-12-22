'use client';

import { Suspense } from 'react';
import Sender from '@/components/telegram/Sender';

export default function SendPage() {
  return (
    <Suspense>
      <Sender />
    </Suspense>
  );
}
