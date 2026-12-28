import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { RowActions } from '@vritti/quantum-ui/DataTable';
import { Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useDeleteUom } from '@/hooks/organization/uom';
import type { UomData } from '@/schemas/uom';
import { EditOwnUomDialog } from '../forms/EditOwnUomDialog';
import { EditStandardUomDialog } from '../forms/EditStandardUomDialog';

// What can be done to a unit the organization has: editing it, and deleting one of its own
export const UomActions: React.FC<{ id: string; unit: UomData }> = ({ id, unit }) => {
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
