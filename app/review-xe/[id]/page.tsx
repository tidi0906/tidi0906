'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import TidiApp from '@/components/TidiApp';

function ReviewDetailContent() {
  const params = useParams<{ id: string }>();
  const reviewId = params?.id ? decodeURIComponent(params.id) : null;
  return <TidiApp mode="review" initialReviewId={reviewId} />;
}

export default function ReviewDetailPage() {
  return (
    <Suspense fallback={null}>
      <ReviewDetailContent />
    </Suspense>
  );
}
