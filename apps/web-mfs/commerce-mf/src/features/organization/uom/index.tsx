import type { RouteObject } from 'react-router-dom';
import { UomActivityPage } from './UomActivityPage';
import { UomPage } from './UomPage';

const routes: RouteObject[] = [
  {
    index: true,
    element: <UomPage />,
  },
  {
    path: 'activity',
    element: <UomActivityPage />,
  },
];

export default routes;
