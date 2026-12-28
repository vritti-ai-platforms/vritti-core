import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui-native/context';
import { useConfirm } from '@vritti/quantum-ui-native/hooks';
import { Switch } from '@vritti/quantum-ui-native/Switch';
import { presentLockedAction } from '@vritti/quantum-ui-native/Upsell';
import { useTurnOffUom, useTurnOnUom } from '../../../../hooks/organization/uom';
import type { Uom } from '../../../../types/uom';

interface UomSwitchProps {
  unit: Uom;
  unCode: string;
  disabled: boolean;
}

// Turns a unit of the standard list on or off; one that repeats an own unit takes it over once agreed
export function UomSwitch({ unit, unCode, disabled }: UomSwitchProps) {
  const gate = usePermission(unit.isOn ? ORG_UOM.delete : ORG_UOM.add);
  const confirm = useConfirm();
  const [turnOn, { loading: turningOn }] = useTurnOnUom();
  const [turnOff, { loading: turningOff }] = useTurnOffUom();
  const { ownTwin } = unit;

  const toggle = async (isOn: boolean) => {
    if (gate.locked) {
      presentLockedAction(gate, 'sheet');
      return;
    }
    if (!isOn) {
      await turnOff({ variables: { unCode } });
      return;
    }
    const agreed =
      ownTwin === null ||
      (await confirm({
        title: `Use the standard ${unit.name}?`,
        description: `Your unit ${ownTwin.name} (${ownTwin.symbol}) is the same size, so it becomes the standard one everywhere it is used. No quantity changes.`,
        confirmLabel: 'Turn on',
      }));
    if (agreed) await turnOn({ variables: { unCode } });
  };

  return (
    <Switch
      checked={unit.isOn}
      disabled={disabled || !gate.granted || turningOn || turningOff}
      onCheckedChange={toggle}
    />
  );
}
