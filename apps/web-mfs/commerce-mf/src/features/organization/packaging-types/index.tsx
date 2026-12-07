import { Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { PackagingTypesPage } from './PackagingTypesPage';
import { PackagingTypesPageSkeleton } from './PackagingTypesPageSkeleton';

const routes: RouteObject[] = [
  {
    index: true,
    element: (
      <Suspense fallback={<PackagingTypesPageSkeleton />}>
        <PackagingTypesPage />
      </Suspense>
    ),
  },
];

export default routes;
