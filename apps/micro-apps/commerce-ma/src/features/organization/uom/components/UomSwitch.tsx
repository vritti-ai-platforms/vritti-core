import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui-native/context';
import { useConfirm } from '@vritti/quantum-ui-native/hooks';
import { Switch } from '@vritti/quantum-ui-native/Switch';
import { presentLockedAction } from '@vritti/quantum-ui-native/Upsell';
import { useAddStandardUom, useDeleteUom } from '../../../../hooks/organization/uom';
import type { Uom } from '../../../../types/uom';

interface UomSwitchProps {
  unit: Uom;
  unCode: string;
  // The key of the unit's measure; undefined for a packing unit
  measureKey: string | undefined;
  disabled: boolean;
}

// Adds a unit of the standard list, or removes it; one that repeats an own unit takes it over once agreed
export function UomSwitch({ unit, unCode, measureKey, disabled }: UomSwitchProps) {
  const gate = usePermission(unit.isOn ? ORG_UOM.delete : ORG_UOM.add);
  const confirm = useConfirm();
  const [addUnit, { loading: adding }] = useAddStandardUom();
  const [removeUnit, { loading: removing }] = useDeleteUom();
  const { ownTwin } = unit;

  const toggle = async (isOn: boolean) => {
    if (gate.locked) {
      presentLockedAction(gate, 'sheet');
      return;
    }
    if (!isOn) {
      if (unit.id !== null) await removeUnit({ variables: { id: unit.id, measure: measureKey } });
      return;
    }
    const agreed =
      ownTwin === null ||
      (await confirm({
        title: `Use the standard ${unit.name}?`,
        description: `Your unit ${ownTwin.name} (${ownTwin.symbol}) is the same size, so it becomes the standard one everywhere it is used. No quantity changes.`,
        confirmLabel: 'Add',
      }));
    if (agreed) await addUnit({ variables: { unCode } });
  };

  // Shows what was chosen while it is saved
  const isOn = adding || (unit.isOn && !removing);

  return <Switch checked={isOn} disabled={disabled || !gate.granted || adding || removing} onCheckedChange={toggle} />;
}
