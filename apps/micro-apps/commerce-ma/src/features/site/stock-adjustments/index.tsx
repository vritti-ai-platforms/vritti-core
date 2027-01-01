import { FlashList } from '@vritti/quantum-ui-native/FlashList';
import { PushNavigator, type PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { ScreenHeader } from '@vritti/quantum-ui-native/ScreenHeader';
import { Text } from '@vritti/quantum-ui-native/Text';
import { View } from 'react-native';

const PLACEHOLDERS = Array.from({ length: 30 }, (_, index) => index + 1);

function StockAdjustmentsList() {
  return (
    <FlashList
      screenScroll
      data={PLACEHOLDERS}
      keyExtractor={String}
      contentContainerStyle={{ padding: 16 }}
      ItemSeparatorComponent={() => <View className="h-3" />}
      renderItem={({ item: id }) => (
        <View className="rounded-xl border border-border bg-card p-4">
          <Text className="text-base font-semibold text-foreground">Adjustment #{id}</Text>
          <Text className="text-sm text-muted-foreground">Placeholder row {id}</Text>
        </View>
      )}
    />
  );
}

const screens: ReadonlyArray<PushScreenConfig<'StockAdjustmentsList'>> = [
  {
    name: 'StockAdjustmentsList',
    component: StockAdjustmentsList,
    header: () => <ScreenHeader title="Stock Adjustments" subtitle="Manage stock adjustments" />,
  },
];

export default function StockAdjustmentsScreen() {
  return <PushNavigator initialRoute="StockAdjustmentsList" screens={screens} />;
}
