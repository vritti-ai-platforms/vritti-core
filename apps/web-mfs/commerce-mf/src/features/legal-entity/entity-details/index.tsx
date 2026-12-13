import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { EntityDetailsPage } from './EntityDetailsPage';
import { EntityDetailsPageSkeleton } from './EntityDetailsPageSkeleton';

const routes: RouteObject[] = [
  {
    index: true,
    element: (
      <Suspense fallback={<EntityDetailsPageSkeleton />}>
        <EntityDetailsPage />
      </Suspense>
    ),
  },
];

export default routes;
