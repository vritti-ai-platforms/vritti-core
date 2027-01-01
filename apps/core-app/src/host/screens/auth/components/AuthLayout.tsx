import { usePlatformInfo } from '@vritti/quantum-ui-native/hooks';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { Text } from '@vritti/quantum-ui-native/Text';
import type { ReactNode } from 'react';
import { Keyboard, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HEADER_HEIGHT = 54;
// The part of the screen a keyboard takes, kept free under fields so nothing moves when it opens
const KEYBOARD_SHARE = 0.34;

interface AuthLayoutProps {
  brand: ReactNode;
  title: string;
  description: ReactNode;
  hasFields?: boolean;
  children: ReactNode;
}

// The frame every sign-in screen shares: who you are signing in to, the step, then its fields
export const AuthLayout = ({ brand, title, description, hasFields, children }: AuthLayoutProps) => {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { version } = usePlatformInfo();
  // From iOS 26 the header is see-through and lies over the screen; elsewhere the screen starts below it
  const paddingTop = Platform.OS === 'ios' && version >= 26 ? insets.top + HEADER_HEIGHT : 0;

  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ flex: 1, paddingTop, paddingBottom: insets.bottom }}
    >
      <ScreenContainer
        scrollable
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow justify-center gap-8 px-6 py-4"
        contentContainerStyle={hasFields ? { paddingBottom: height * KEYBOARD_SHARE } : undefined}
      >
        <View className="items-center">{brand}</View>
        <View className="items-center gap-1">
          <Text className="text-center text-3xl font-bold">{title}</Text>
          {typeof description === 'string' ? (
            <Text className="text-center text-base text-muted-foreground">{description}</Text>
          ) : (
            description
          )}
        </View>
        {children}
      </ScreenContainer>
    </Pressable>
  );
};
