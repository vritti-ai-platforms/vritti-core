import { ScreenHeader } from '@vritti/quantum-ui-native/ScreenHeader';
import { Text } from '@vritti/quantum-ui-native/Text';
import { View } from 'react-native';

export function ComingSoonScreen({ name }: { name: string }) {
  return (
    <View className="flex-1">
      <ScreenHeader title={name} />
      <View className="flex-1 items-center justify-center gap-2 p-6">
        <Text className="text-base font-medium text-primary-ink">Coming Soon</Text>
        <Text className="text-center text-sm text-muted-foreground">
          This feature is available on the web. Mobile support is on the way.
        </Text>
      </View>
    </View>
  );
}
