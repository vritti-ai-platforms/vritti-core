import type { PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { HomeScreen } from '../../screens/home/HomeScreen';

export type HomeRoute = 'Home';

// The first screen after signing in, and the root of the authenticated stack: picking a workspace opens it on top
export const homeRoutes: ReadonlyArray<PushScreenConfig<HomeRoute>> = [
  { name: 'Home', component: HomeScreen, title: 'Home' },
];
