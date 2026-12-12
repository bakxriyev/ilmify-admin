'use client';

import { use } from 'react';
import { TestEditor } from '@/components/mock/TestEditor';

export default function SuperMockTestPage({ params }: { params: Promise<{ id: string }> }) {
  return <TestEditor id={Number(use(params).id)} base="/super-admin/mock" />;
}
