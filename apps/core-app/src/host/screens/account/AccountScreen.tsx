import { BottomSheet, type BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { Card } from '@vritti/quantum-ui-native/Card';
import { CardPressable } from '@vritti/quantum-ui-native/CardPressable';
import { DynamicIcon } from '@vritti/quantum-ui-native/DynamicIcon';
import { usePushNavigator, useTheme } from '@vritti/quantum-ui-native/hooks';
import { SectionHeader } from '@vritti/quantum-ui-native/Label';
import { ListGroup, ListItem } from '@vritti/quantum-ui-native/ListItem';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { Text } from '@vritti/quantum-ui-native/Text';
import { useRef } from 'react';
import { Alert as NativeAlert, View } from 'react-native';
import { useAuth } from '../../providers/AuthProvider';
import type { HostAppRoute } from '../../routes';
import { SiteSwitcher } from './components/SiteSwitcher';
import { getInitials } from './utils';

type ThemePreferenceValue = 'system' | 'light' | 'dark';

const THEME_LABEL: Record<ThemePreferenceValue, string> = { system: 'System', light: 'Light', dark: 'Dark' };

export const AccountScreen = () => {
  const { user, org, logout } = useAuth();
  const { push } = usePushNavigator<HostAppRoute>();
  const { isDark, colorScheme, themePreference, setThemePreference } = useTheme();
  const themeSheetRef = useRef<BottomSheetRef>(null);
  const pendingThemeRef = useRef<ThemePreferenceValue | null>(null);

  // Defer setThemePreference until the sheet closes — on Android the theme flip remounts the navigators under the BottomSheetModal Portal and crashes if worklets are still running.
  const handleSelectTheme = (value: ThemePreferenceValue) => {
    pendingThemeRef.current = value;
    themeSheetRef.current?.dismiss();
  };

  const handleThemeSheetDismiss = () => {
    const pending = pendingThemeRef.current;
    if (!pending) return;
    pendingThemeRef.current = null;
    void setThemePreference(pending);
  };

  const handleLogout = () => {
    NativeAlert.alert('Sign out', 'Are you sure you want to sign out of this session?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <ScreenContainer scrollable contentContainerClassName="gap-6 p-4 pb-28">
      <Card variant="brand" className="flex-row items-center gap-4 p-5">
        <View className="size-14 items-center justify-center rounded-full border border-primary-foreground/25 bg-primary-foreground/15">
          <Text className="text-lg font-bold">{getInitials(user?.fullName)}</Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-lg font-semibold" numberOfLines={1}>
            {user?.fullName}
          </Text>
          <Text className="text-sm opacity-80" numberOfLines={1}>
            {user?.email}
          </Text>
          <Text className="text-sm opacity-80" numberOfLines={1}>
            {org?.name}
          </Text>
        </View>
      </Card>

      <SiteSwitcher />

      <View className="gap-2">
        <SectionHeader title="Account" className="px-4" />
        <ListGroup>
          <ListItem
            icon={{ sfSymbol: 'person', materialSymbol: 'person' }}
            title="Profile"
            onPress={() => push('AccountProfile')}
          />
          <ListItem
            icon={{ sfSymbol: 'lock', materialSymbol: 'lock' }}
            title="Password"
            onPress={() => push('AccountPassword')}
          />
          <ListItem
            icon={{ sfSymbol: 'iphone', materialSymbol: 'devices' }}
            title="Sessions"
            description="Where you are signed in"
            onPress={() => push('AccountSessions')}
          />
        </ListGroup>
      </View>

      <View className="gap-2">
        <SectionHeader title="Preferences" className="px-4" />
        <ListGroup>
          <ListItem
            icon={{ sfSymbol: 'circle.lefthalf.filled', materialSymbol: 'contrast' }}
            title="Appearance"
            meta={THEME_LABEL[themePreference]}
            onPress={() => void themeSheetRef.current?.present()}
          />
        </ListGroup>
      </View>

      <ListGroup>
        <ListItem
          icon={{ sfSymbol: 'rectangle.portrait.and.arrow.right', materialSymbol: 'logout' }}
          tone="destructive"
          title="Sign out"
          trailing={null}
          onPress={handleLogout}
        />
      </ListGroup>

      <BottomSheet ref={themeSheetRef} detents={['auto']} onDismiss={handleThemeSheetDismiss}>
        <View className="gap-5 px-4 pb-8 pt-2">
          <View className="gap-1">
            <Text className="text-base font-semibold text-foreground">Appearance</Text>
            <Text className="text-sm text-muted-foreground">
              Currently {isDark ? 'Dark' : 'Light'} · {colorScheme} mode
            </Text>
          </View>
          <View className="flex-row gap-3">
            {(
              [
                {
                  value: 'system',
                  label: 'System',
                  hint: 'Follows device',
                  icon: { sfSymbol: 'gearshape', materialSymbol: 'settings' },
                },
                {
                  value: 'light',
                  label: 'Light',
                  hint: 'Always light',
                  icon: { sfSymbol: 'sun.max', materialSymbol: 'light_mode' },
                },
                {
                  value: 'dark',
                  label: 'Dark',
                  hint: 'Always dark',
                  icon: { sfSymbol: 'moon', materialSymbol: 'dark_mode' },
                },
              ] as const
            ).map(({ value, label, hint, icon }) => (
              <CardPressable
                key={value}
                selected={themePreference === value}
                onPress={() => handleSelectTheme(value)}
                className="flex-1 items-center gap-2 rounded-xl border border-border bg-card p-4"
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <DynamicIcon icon={icon} size={20} className="text-foreground" />
                </View>
                <View className="items-center gap-0.5">
                  <Text className="text-[13px] font-semibold text-foreground">{label}</Text>
                  <Text className="text-center text-[11px] text-muted-foreground">{hint}</Text>
                </View>
              </CardPressable>
            ))}
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
};
