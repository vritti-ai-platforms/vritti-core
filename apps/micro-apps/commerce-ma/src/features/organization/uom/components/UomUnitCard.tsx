import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { ActionCard } from '@vritti/quantum-ui-native/ActionCard';
import { useFormatters } from '@vritti/quantum-ui-native/hooks';
import { Text } from '@vritti/quantum-ui-native/Text';
import { View } from 'react-native';
import { useDeleteUom } from '../../../../hooks/organization/uom';
import type { Uom } from '../../../../types/uom';
import { UomSwitch } from './UomSwitch';

// Says why a unit's switch or delete is held back; null when neither is
function heldBackReason(unit: Uom): string | null {
  if (unit.ownTwin !== null && !unit.ownTwin.sameSize) {
    return `Your own unit ${unit.ownTwin.name} (${unit.ownTwin.symbol}) is another size. Rename it to use this one too.`;
  }
  if (!unit.isUsed) return null;
  return "In use, so it can't be removed";
}

interface UomUnitCardProps {
  unit: Uom;
  // The key of the unit's measure; undefined for a packing unit
  measureKey: string | undefined;
  onEdit: (unit: Uom) => void;
}

// One unit: its size, its decimals once it is on, and its switch or, for an own one, its delete
export function UomUnitCard({ unit, measureKey, onEdit }: UomUnitCardProps) {
  const fmt = useFormatters();
  const [deleteUom] = useDeleteUom();
  const { id } = unit;
  const heldBack = heldBackReason(unit);

  return (
    <ActionCard
      title={unit.name}
      leading={unit.symbol}
      onEdit={id === null ? undefined : () => onEdit(unit)}
      editPermission={ORG_UOM.edit}
      editAccessibilityLabel="Edit unit"
      onDelete={
        id === null || unit.isStandard || unit.isUsed
          ? undefined
          : () => deleteUom({ variables: { id, measure: measureKey } })
      }
      deletePermission={ORG_UOM.delete}
      deleteAccessibilityLabel="Remove unit"
      deleteMessage={`${unit.name} (${unit.symbol}) will be removed. This can't be undone.`}
      rightActions={
        unit.isStandard && unit.unCode !== null ? (
          <UomSwitch unit={unit} unCode={unit.unCode} measureKey={measureKey} disabled={heldBack !== null} />
        ) : undefined
      }
    >
      <View className="gap-1 px-4 pb-4 pt-2">
        {unit.baseOffset !== null ? (
          <Text className="text-sm text-muted-foreground">For product properties only, not for counting stock</Text>
        ) : null}
        {unit.baseSymbol !== null && unit.baseOffset === null ? (
          <Text className="font-mono text-sm text-foreground">
            {fmt.number(unit.uomQty).primary} {unit.symbol} = {fmt.number(unit.baseUomQty).primary} {unit.baseSymbol}
          </Text>
        ) : null}
        {unit.isOn ? (
          <Text className="text-xs text-muted-foreground">
            {unit.decimals === 0 ? 'Whole numbers' : `Decimals: ${unit.decimals}`}
          </Text>
        ) : null}
        {heldBack !== null ? <Text className="text-xs text-muted-foreground">{heldBack}</Text> : null}
      </View>
    </ActionCard>
  );
}
