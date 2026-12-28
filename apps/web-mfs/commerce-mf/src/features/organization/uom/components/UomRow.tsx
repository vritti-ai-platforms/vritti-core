import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import { RowActions } from '@vritti/quantum-ui/DataTable';
import { useConfirm, useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { CompactSwitch } from '@vritti/quantum-ui/Switch';
import { Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useDeleteUom, useTurnOffUom, useTurnOnUom } from '@/hooks/organization/uom';
import type { UomData } from '@/schemas/uom';
import { EditOwnUomDialog } from '../forms/EditOwnUomDialog';
import { EditStandardUomDialog } from '../forms/EditStandardUomDialog';

// One unit: its switch when it is of the standard list, its size, and its decimals once the organization has it
export const UomRow: React.FC<{ unit: UomData }> = ({ unit }) => {
  const fmt = useFormatters();
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <div className="flex w-8 shrink-0 justify-center">
        {unit.isStandard && unit.unCode !== null && <UomSwitch unit={unit} unCode={unit.unCode} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={unit.isOn ? 'font-medium' : 'text-muted-foreground'}>{unit.name}</span>
          <span className="font-mono text-muted-foreground text-sm">{unit.symbol}</span>
          {!unit.isStandard && <Badge variant="outline">Your own</Badge>}
        </div>
        {unit.baseSymbol !== null && unit.baseOffset === null && (
          <span className="font-mono text-muted-foreground text-xs">
            {fmt.number(unit.uomQty).primary} {unit.symbol} = {fmt.number(unit.baseUomQty).primary} {unit.baseSymbol}
          </span>
        )}
        {unit.baseOffset !== null && (
          <span className="text-muted-foreground text-xs">For product properties only, not for counting stock</span>
        )}
      </div>
      {unit.id !== null && (
        <>
          <span className="shrink-0 text-muted-foreground text-sm">
            {unit.decimals === 0 ? 'Whole numbers' : pluralize('decimal', unit.decimals, true)}
          </span>
          <OnUomActions id={unit.id} unit={unit} />
        </>
      )}
    </div>
  );
};

const UomSwitch: React.FC<{ unit: UomData; unCode: string }> = ({ unit, unCode }) => {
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

const OnUomActions: React.FC<{ id: string; unit: UomData }> = ({ id, unit }) => {
  const deleteMutation = useDeleteUom();
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: ORG_UOM.edit,
          dialog: {
            title: `Edit ${unit.name}`,
            description: unit.isStandard
              ? 'Its name, symbol and size come from the standard list.'
              : 'Its size changes only while nothing uses it.',
            content: (close) =>
              unit.isStandard ? (
                <EditStandardUomDialog id={id} unit={unit} onSuccess={close} onCancel={close} />
              ) : (
                <EditOwnUomDialog id={id} unit={unit} onSuccess={close} onCancel={close} />
              ),
          },
        },
        ...(unit.isStandard
          ? []
          : [
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive' as const,
                permission: ORG_UOM.delete,
                disabled: unit.isUsed,
                disabledTip: `${unit.name} is in use, so it can't be deleted`,
                confirm: {
                  title: `Delete "${unit.name}"?`,
                  description: 'This unit will be permanently removed.',
                  confirmLabel: 'Delete',
                  variant: 'destructive' as const,
                },
                onClick: () => deleteMutation.mutateAsync(id),
              },
            ]),
      ]}
    />
  );
};
