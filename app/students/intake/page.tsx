'use client';

import Layout from '@/components/Layout';
import { TrialBoard } from '@/components/leads/TrialBoard';

/** The same window opens from the students section and from the CRM. */
export default function TrialsPage() {
  return (
    <Layout>
      <TrialBoard />
    </Layout>
  );
}
