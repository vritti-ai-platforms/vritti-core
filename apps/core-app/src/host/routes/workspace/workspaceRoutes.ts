import type { PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { WorkspaceTabsScreen } from '../../screens/workspace/WorkspaceTabsScreen';

export type WorkspaceRoute = 'WorkspaceTabs';

export const workspaceRoutes: ReadonlyArray<PushScreenConfig<WorkspaceRoute>> = [
  { name: 'WorkspaceTabs', component: WorkspaceTabsScreen, headerShown: false },
];
