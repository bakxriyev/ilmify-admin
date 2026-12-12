'use client';

import { use } from 'react';
import Layout from '@/components/Layout';
import { TestEditor } from '@/components/mock/TestEditor';

export default function MockTestPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  return (
    <Layout>
      <TestEditor id={id} base="/mock/tests" />
    </Layout>
  );
}
