import type { RouteObject } from 'react-router-dom';
import { PropertiesActivityPage } from './PropertiesActivityPage';
import { PropertiesPage } from './PropertiesPage';

const routes: RouteObject[] = [
  { index: true, element: <PropertiesPage /> },
  { path: 'activity', element: <PropertiesActivityPage /> },
];

export default routes;
