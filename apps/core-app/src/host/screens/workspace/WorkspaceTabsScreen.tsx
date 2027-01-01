import { DynamicFeatureNavigator } from '../../mf/DynamicFeatureNavigator';

// The chosen workspace's features as tabs; PermissionProvider wraps the authenticated stack in AppRender
export const WorkspaceTabsScreen = () => <DynamicFeatureNavigator />;
