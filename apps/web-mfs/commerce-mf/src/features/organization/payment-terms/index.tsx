import { Suspense } from 'react';
import { type RouteObject } from 'react-router-dom';
import { PaymentTermDetailPage } from './PaymentTermDetailPage';
import { PaymentTermDetailPageSkeleton } from './PaymentTermDetailPageSkeleton';
import { PaymentTermsPage } from './PaymentTermsPage';

const routes: RouteObject[] = [
  { index: true, element: <PaymentTermsPage /> },
  {
    path: ':paymentTermSlug',
    element: (
      <Suspense fallback={<PaymentTermDetailPageSkeleton />}>
        <PaymentTermDetailPage />
      </Suspense>
    ),
  },
];

export default routes;
