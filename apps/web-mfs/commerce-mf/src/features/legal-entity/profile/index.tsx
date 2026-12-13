import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { LegalEntityProfilePage } from './LegalEntityProfilePage';
import { LegalEntityProfilePageSkeleton } from './LegalEntityProfilePageSkeleton';

const routes: RouteObject[] = [
  {
    index: true,
    element: (
      <Suspense fallback={<LegalEntityProfilePageSkeleton />}>
        <LegalEntityProfilePage />
      </Suspense>
    ),
  },
];

export default routes;
