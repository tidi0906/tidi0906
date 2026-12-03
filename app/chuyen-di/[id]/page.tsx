'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import TidiApp from '@/components/TidiApp';

function TripWorkspaceContent() {
  const params = useParams<{ id: string }>();
  const tripId = params?.id ? decodeURIComponent(params.id) : null;
  return <TidiApp mode="travel-workspace" initialTripId={tripId} />;
}

export default function TripWorkspacePage() {
  return (
    <Suspense fallback={null}>
      <TripWorkspaceContent />
    </Suspense>
  );
}
