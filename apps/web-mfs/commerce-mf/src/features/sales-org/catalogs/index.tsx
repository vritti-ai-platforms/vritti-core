import { Suspense } from 'react';
import { type RouteObject } from 'react-router-dom';
import { CatalogDetailPage } from './CatalogDetailPage';
import { CatalogDetailPageSkeleton } from './CatalogDetailPageSkeleton';
import { CatalogsPage } from './CatalogsPage';

const routes: RouteObject[] = [
  { index: true, element: <CatalogsPage /> },
  {
    path: ':catalogSlug',
    element: (
      <Suspense fallback={<CatalogDetailPageSkeleton />}>
        <CatalogDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
