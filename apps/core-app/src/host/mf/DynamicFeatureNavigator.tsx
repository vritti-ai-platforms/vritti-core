import { BottomNavigation, type RouteConfig, type TabIcon } from '@vritti/quantum-ui-native/BottomNavigation';
import { HeaderStartActionProvider } from '@vritti/quantum-ui-native/context';
import { usePushNavigator } from '@vritti/quantum-ui-native/hooks';
import { PushNavigator, type PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { ScreenHeader } from '@vritti/quantum-ui-native/ScreenHeader';
import { Spinner } from '@vritti/quantum-ui-native/Spinner';
import { Text } from '@vritti/quantum-ui-native/Text';
import { lockVariant, Upsell } from '@vritti/quantum-ui-native/Upsell';
import { useMemo } from 'react';
import { View } from 'react-native';
import { remoteNameForCode } from '../config/remotes.config';
import { usePermissionContext } from '../providers/PermissionProvider';
import type { HostAppRoute } from '../routes';
import { RemoteHeader } from './RemoteHeader';
import { RemoteScreen } from './RemoteScreen';

const HOME_ICON = { sfSymbol: 'house', materialSymbol: 'home' } as const;

const NO_FEATURES: ReadonlyArray<PushScreenConfig> = [
  {
    name: 'NoFeatures',
    component: () => (
      <ScreenContainer scrollable contentContainerClassName="p-4">
        <Text className="text-muted-foreground">
          Nothing in this workspace is open to you on mobile. Ask your administrator for access.
        </Text>
      </ScreenContainer>
    ),
    header: () => <ScreenHeader title="No features" />,
  },
];

// The workspace's features as tabs, with the way home at the start of each one's first screen
export const DynamicFeatureNavigator = () => {
  const { features, isLoadingSites, isLoadingPermissions } = usePermissionContext();
  const { popToRoot } = usePushNavigator<HostAppRoute>();
  const home = useMemo(() => ({ icon: HOME_ICON, label: 'Home', onPress: popToRoot }), [popToRoot]);

  const routes = useMemo<RouteConfig[]>(
    () =>
      features.map((feature) => {
        // Server sends the mobile microfrontend's code via SSE (X-Platform header drives the pick)
        const remoteName = remoteNameForCode(feature.route.microfrontendCode);
        const moduleName = feature.route.exposedModule;
        // Locked features render the lock screen instead of loading the micro-app — PLAN → amber upsell,
        // SITE (any non-PLAN reason) → destructive "Not enabled for this site" (via the Upsell variant).
        const locked = feature.locked;
        const variant = lockVariant(feature.lockReason);
        return {
          name: feature.route.routePrefix,
          component: locked
            ? () => <Upsell featureName={feature.name} unlockPlans={feature.unlockPlans} variant={variant} />
            : RemoteScreen,
          params: { remoteName, moduleName },
          // Icon names arrive as plain strings from the API; cast to TabIcon since they're validated at write time and trusted at runtime.
          icon: {
            sfSymbol: feature.sfSymbol,
            materialSymbol: feature.materialSymbol,
          } as TabIcon,
          label: feature.name,
          locked: feature.locked,
          header: () =>
            locked ? (
              <ScreenHeader title={feature.name} />
            ) : (
              <RemoteHeader remoteName={remoteName} moduleName={moduleName} />
            ),
        };
      }),
    [features],
  );

  if (isLoadingSites || isLoadingPermissions) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Spinner size="large" />
      </View>
    );
  }

  // No BU key here — BottomNavigation rebuilds its own Tab.Navigator on route-set change; a redundant outer remount churned react-native-screens and blanked tabs.
  return (
    <HeaderStartActionProvider value={home}>
      {routes.length > 0 ? (
        <BottomNavigation routes={routes} />
      ) : (
        <PushNavigator initialRoute="NoFeatures" screens={NO_FEATURES} />
      )}
    </HeaderStartActionProvider>
  );
};
