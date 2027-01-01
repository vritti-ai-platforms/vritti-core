import { Text } from '@vritti/quantum-ui-native/Text';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VapLogo } from './VapLogo';

// As on the phone's own launch screen, which this takes over from: the same logo, 168 wide, in the middle of the screen
const LOGO_HEIGHT = (168 * 57) / 119;
const LINE_WIDTH = 96;
const PULSE_WIDTH = 24;

// Two points and what travels between them, after the joined dots in the logo's V
const ConnectingLine = () => {
  const travelled = useSharedValue(0);

  useEffect(() => {
    travelled.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [travelled]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: travelled.value * (LINE_WIDTH - PULSE_WIDTH) }],
  }));

  return (
    <View className="flex-row items-center">
      <View className="size-2 rounded-full border border-muted-foreground" />
      <View className="h-0.5 justify-center" style={{ width: LINE_WIDTH }}>
        <View className="h-px bg-border" />
        <Animated.View
          className="absolute h-0.5 rounded-full bg-primary-ink"
          style={[{ width: PULSE_WIDTH }, pulseStyle]}
        />
      </View>
      <View className="size-2 rounded-full border border-muted-foreground" />
    </View>
  );
};

interface StartupSplashScreenProps {
  statusText: string;
}

export const StartupSplashScreen = ({ statusText }: StartupSplashScreenProps) => {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <VapLogo height={LOGO_HEIGHT} />
      {/* Below the middle without moving the logo from it */}
      <View className="absolute inset-x-0 top-1/2 items-center pt-14">
        <ConnectingLine />
      </View>
      <Text
        accessibilityLiveRegion="polite"
        className="absolute text-center text-sm text-muted-foreground"
        style={{ bottom: insets.bottom + 32 }}
      >
        {statusText}
      </Text>
    </View>
  );
};
