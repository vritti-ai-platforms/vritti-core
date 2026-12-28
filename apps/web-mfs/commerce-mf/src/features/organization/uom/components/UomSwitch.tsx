import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import { CompactSwitch } from '@vritti/quantum-ui/Switch';
import type React from 'react';
import { useTurnOffUom, useTurnOnUom } from '@/hooks/organization/uom';
import type { UomData } from '@/schemas/uom';

// Turns a unit of the standard list on or off
export const UomSwitch: React.FC<{ unit: UomData; unCode: string }> = ({ unit, unCode }) => {
  const confirm = useConfirm();
  const turnOnMutation = useTurnOnUom();
  const turnOffMutation = useTurnOffUom();
  const { ownTwin } = unit;
  const blockedByOwn = ownTwin !== null && !ownTwin.sameSize;

  const toggle = (isOn: boolean) => {
    if (!isOn) return turnOffMutation.mutate(unCode);
    if (ownTwin === null) return turnOnMutation.mutate(unCode);
    void confirm({
      title: `Use the standard ${unit.name}?`,
      description: `Your unit ${ownTwin.name} (${ownTwin.symbol}) is the same size, so it becomes the standard one everywhere it is used. No quantity changes.`,
      confirmLabel: 'Turn On',
      onConfirm: () => turnOnMutation.mutateAsync(unCode),
    });
  };

  return (
    <CompactSwitch
      checked={unit.isOn}
      permission={unit.isOn ? ORG_UOM.delete : ORG_UOM.add}
      disabled={turnOnMutation.isPending || turnOffMutation.isPending || (unit.isOn && unit.isUsed) || blockedByOwn}
      disabledTip={
        blockedByOwn
          ? `Your own unit ${ownTwin.name} (${ownTwin.symbol}) is another size. Rename it to use this one too.`
          : unit.isOn && unit.isUsed
            ? `${unit.name} is in use, so it can't be turned off`
            : undefined
      }
      onCheckedChange={toggle}
      aria-label={`Use ${unit.name}`}
    />
  );
};
