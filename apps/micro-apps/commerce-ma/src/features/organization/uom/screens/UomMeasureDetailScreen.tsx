import { NetworkStatus } from '@apollo/client';
import type { RouteProp } from '@react-navigation/native';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import type { BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { Fab } from '@vritti/quantum-ui-native/Fab';
import { FlashList } from '@vritti/quantum-ui-native/FlashList';
import { useCreateEditSheet, useNavigationHeader } from '@vritti/quantum-ui-native/hooks';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { Spinner } from '@vritti/quantum-ui-native/Spinner';
import { Text } from '@vritti/quantum-ui-native/Text';
import { useCallback, useRef } from 'react';
import { RefreshControl, View } from 'react-native';
import { useUoms } from '../../../../hooks/organization/uom';
import { useUomMeasures } from '../../../../hooks/organization/uom-measures';
import type { Uom } from '../../../../types/uom';
import type { UomMeasure } from '../../../../types/uom-measures';
import { UomMeasureActionsMenu } from '../components/UomMeasureActionsMenu';
import { UomUnitCard } from '../components/UomUnitCard';
import { AddUomSheet } from '../forms/AddUomSheet';
import { EditUomSheet } from '../forms/EditUomSheet';
import { RenameUomMeasureSheet } from '../forms/RenameUomMeasureSheet';
import type { UomMeasureDetailParams } from '../types';

interface UomMeasureDetailProps {
  route: RouteProp<{ UomMeasureDetail: UomMeasureDetailParams }, 'UomMeasureDetail'>;
}

// The units of one measure, or the packing units
export function UomMeasureDetail({ route }: UomMeasureDetailProps) {
  const { measureKey } = route.params;
  return measureKey === undefined ? <PackingUnits /> : <MeasureUnits measureKey={measureKey} />;
}

function PackingUnits() {
  useNavigationHeader({ title: 'Packing Units' });
  return <UnitList measure={null} />;
}

function MeasureUnits({ measureKey }: { measureKey: string }) {
  const { data, loading } = useUomMeasures();
  const measure = data?.uomMeasures.find((candidate) => candidate.key === measureKey);
  const renameSheetRef = useRef<BottomSheetRef>(null);
  const openRename = useCallback(() => renameSheetRef.current?.present(), []);
  const isOwn = measure !== undefined && measure.standardCode === null;

  useNavigationHeader({
    title: measure?.name,
    right:
      isOwn && measure.id ? <UomMeasureActionsMenu id={measure.id} measure={measure} onEdit={openRename} /> : undefined,
  });

  if (measure === undefined) {
    return (
      <ScreenContainer className="flex-1 items-center justify-center">
        {loading ? (
          <Spinner size="large" />
        ) : (
          <Text className="text-base text-muted-foreground">Measure not found.</Text>
        )}
      </ScreenContainer>
    );
  }

  return (
    <>
      <UnitList measure={measure} />
      {isOwn && measure.id !== null ? (
        <RenameUomMeasureSheet ref={renameSheetRef} measure={{ ...measure, id: measure.id }} />
      ) : null}
    </>
  );
}

interface UnitListProps {
  // Null for the packing units
  measure: UomMeasure | null;
}

// Lists the units with their switches, and adds or edits one in a bottom sheet
function UnitList({ measure }: UnitListProps) {
  const { data, loading, error, refetch, networkStatus } = useUoms(measure?.key);
  const units: Uom[] = data?.uoms ?? [];
  const sheet = useCreateEditSheet<Uom>({ editPermission: ORG_UOM.edit });
  const addSheetRef = useRef<BottomSheetRef>(null);

  return (
    <View className="flex-1 bg-background">
      <FlashList
        permission={ORG_UOM.view}
        data={units}
        isLoading={loading && units.length === 0}
        skeletonVariant="card"
        keyExtractor={(unit) => `${unit.id ?? unit.unCode}`}
        refreshControl={
          <RefreshControl refreshing={networkStatus === NetworkStatus.refetch} onRefresh={() => refetch()} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        emptyText={error ? "Couldn't load units." : 'No units yet. The first one you add is what others are sized in.'}
        renderItem={({ item }) => <UomUnitCard unit={item} onEdit={sheet.openEdit} />}
      />
      <Fab onPress={() => addSheetRef.current?.present()} accessibilityLabel="Add unit" permission={ORG_UOM.add} />
      <AddUomSheet ref={addSheetRef} measure={measure} />
      <EditUomSheet ref={sheet.sheetRef} unit={sheet.editing} />
    </View>
  );
}
