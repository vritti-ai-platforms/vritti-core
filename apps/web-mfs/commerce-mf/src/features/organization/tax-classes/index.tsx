import { Suspense } from 'react';
import { type RouteObject } from 'react-router-dom';
import { TaxClassDetailPage } from './TaxClassDetailPage';
import { TaxClassDetailPageSkeleton } from './TaxClassDetailPageSkeleton';
import { TaxClassesPage } from './TaxClassesPage';

const routes: RouteObject[] = [
  { index: true, element: <TaxClassesPage /> },
  {
    path: ':taxClassSlug',
    element: (
      <Suspense fallback={<TaxClassDetailPageSkeleton />}>
        <TaxClassDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
