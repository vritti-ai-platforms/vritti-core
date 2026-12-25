import { Suspense } from 'react';
import { type RouteObject } from 'react-router-dom';
import { CartDetailPage } from './CartDetailPage';
import { CartDetailPageSkeleton } from './CartDetailPageSkeleton';
import { CartsPage } from './CartsPage';

const routes: RouteObject[] = [
  { index: true, element: <CartsPage /> },
  {
    path: ':cartSlug',
    element: (
      <Suspense fallback={<CartDetailPageSkeleton />}>
        <CartDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
