'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import TidiApp from '@/components/TidiApp';

function ReviewPageContent() {
  const searchParams = useSearchParams();
  const xeId = searchParams.get('xe');
  return <TidiApp mode="review" initialReviewId={xeId} />;
}

export default function ReviewPage() {
  return (
    <Suspense fallback={null}>
      <ReviewPageContent />
    </Suspense>
  );
}
