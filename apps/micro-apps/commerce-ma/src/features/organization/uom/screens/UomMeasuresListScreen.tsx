import { NetworkStatus } from '@apollo/client';
import { useNavigation } from '@react-navigation/native';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { CardPressable } from '@vritti/quantum-ui-native/CardPressable';
import { FlashList } from '@vritti/quantum-ui-native/FlashList';
import { useCreateEditSheet } from '@vritti/quantum-ui-native/hooks';
import { useDebouncedScreenSearch } from '@vritti/quantum-ui-native/ScreenContainer';
import { Text } from '@vritti/quantum-ui-native/Text';
import { RefreshControl, View } from 'react-native';
import { useUomMeasures } from '../../../../hooks/organization/uom-measures';
import type { UomMeasure } from '../../../../types/uom-measures';
import { UomMeasureCard } from '../components/UomMeasureCard';
import { UomMeasureFormSheet } from '../forms/UomMeasureFormSheet';
import type { UomNavigation } from '../types';

// The packing units and every measure; tapping one opens its units
export function UomMeasuresList() {
  const navigation = useNavigation() as unknown as UomNavigation;
  const search = useDebouncedScreenSearch().trim().toLowerCase();
  const { data, previousData, loading, refetch, networkStatus } = useUomMeasures();
  const measures: UomMeasure[] = (data ?? previousData)?.uomMeasures ?? [];
  const shown = measures.filter((measure) => measure.name.toLowerCase().includes(search));

  const { sheetRef } = useCreateEditSheet<UomMeasure>({
    registerCreateAction: true,
    createPermission: ORG_UOM.dim.add,
  });

  return (
    <View className="flex-1">
      <FlashList
        screenScroll
        permission={ORG_UOM.dim.view}
        data={shown}
        isLoading={loading && measures.length === 0}
        skeletonVariant="card"
        keyExtractor={(measure) => measure.key}
        contentContainerStyle={{ padding: 16 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListHeaderComponent={
          search ? null : (
            <CardPressable className="mb-3 gap-1 p-4" onPress={() => navigation.navigate('UomMeasureDetail', {})}>
              <Text className="text-base font-bold text-foreground">Packing Units</Text>
              <Text className="text-xs text-muted-foreground">Box, strip, bottle and the like</Text>
            </CardPressable>
          )
        }
        refreshControl={
          <RefreshControl refreshing={networkStatus === NetworkStatus.refetch} onRefresh={() => refetch()} />
        }
        emptyText={search ? 'No measures match your search.' : 'No measures yet.'}
        renderItem={({ item: measure }) => (
          <UomMeasureCard
            measure={measure}
            onPress={() => navigation.navigate('UomMeasureDetail', { measureKey: measure.key })}
          />
        )}
      />
      <UomMeasureFormSheet ref={sheetRef} editing={null} />
    </View>
  );
}
