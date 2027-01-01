import type { RouteObject } from 'react-router-dom';
import { UomPage } from './UomPage';

const routes: RouteObject[] = [
  {
    index: true,
    element: <UomPage />,
  },
];

export default routes;
