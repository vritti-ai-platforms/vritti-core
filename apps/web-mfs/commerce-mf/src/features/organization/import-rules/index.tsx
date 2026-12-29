import type { RouteObject } from 'react-router-dom';
import { ImportRulesActivityPage } from './ImportRulesActivityPage';
import { ImportRulesPage } from './ImportRulesPage';

const routes: RouteObject[] = [
  { index: true, element: <ImportRulesPage /> },
  { path: 'activity', element: <ImportRulesActivityPage /> },
];

export default routes;
