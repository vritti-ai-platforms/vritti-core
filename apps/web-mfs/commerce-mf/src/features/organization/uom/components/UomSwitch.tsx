import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import type React from 'react';
import { useCreateUom, useDeleteUom } from '@/hooks/organization/uom';
import { NewUomKindValues, type UomData } from '@/schemas/uom';

// Adds a unit of the standard list, or removes it
export const UomSwitch: React.FC<{ unit: UomData; unCode: string }> = ({ unit, unCode }) => {
  const confirm = useConfirm();
  const addMutation = useCreateUom();
  const removeMutation = useDeleteUom();
  const { ownTwin } = unit;
  const blockedByOwn = ownTwin !== null && !ownTwin.sameSize;

  const toggle = (isOn: boolean) => {
    if (!isOn) {
      if (unit.id !== null) removeMutation.mutate(unit.id);
      return;
    }
    if (ownTwin === null) return addMutation.mutate({ kind: NewUomKindValues.STANDARD, unCode });
    void confirm({
      title: `Use the standard ${unit.name}?`,
      description: `Your unit ${ownTwin.name} (${ownTwin.symbol}) is the same size, so it becomes the standard one everywhere it is used. No quantity changes.`,
      confirmLabel: 'Add',
      onConfirm: () => addMutation.mutateAsync({ kind: NewUomKindValues.STANDARD, unCode }),
    });
  };

  return (
    <StatusSwitch
      checked={unit.isOn}
      activeLabel="On"
      inactiveLabel="Off"
      permission={unit.isOn ? ORG_UOM.delete : ORG_UOM.add}
      isLoading={addMutation.isPending || removeMutation.isPending}
      disabled={(unit.isOn && unit.isUsed) || blockedByOwn}
      disabledTip={
        blockedByOwn
          ? `Your own unit ${ownTwin.name} (${ownTwin.symbol}) is another size. Rename it to use this one too.`
          : unit.isOn && unit.isUsed
            ? `${unit.name} is in use, so it can't be removed`
            : undefined
      }
      onCheckedChange={toggle}
      ariaLabel={`Use ${unit.name}`}
    />
  );
};
