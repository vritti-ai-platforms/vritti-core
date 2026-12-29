import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { Landmark, Pencil, Truck } from 'lucide-react';
import type React from 'react';
import { useSetImportConsignmentStatus } from '@/hooks/legal-entity/import-consignments';
import {
  type ImportConsignment,
  ImportConsignmentStatusValues,
  type SetImportConsignmentStatusVars,
} from '@/schemas/import-consignments';
import { EditImportConsignmentForm } from './forms/EditImportConsignmentForm';

interface ImportConsignmentActionsProps {
  consignment: ImportConsignment;
}

// Moves a consignment along its way until its declaration clears it, and edits how it travels
export const ImportConsignmentActions: React.FC<ImportConsignmentActionsProps> = ({ consignment }) => {
  const confirm = useConfirm();
  const editDialog = useDialog();
  const statusMutation = useSetImportConsignmentStatus();
  const { status, consignmentNumber } = consignment;
  const { PLANNED, IN_TRANSIT } = ImportConsignmentStatusValues;

  // Confirms and moves the consignment to its next step
  const moveTo = (next: SetImportConsignmentStatusVars['status'], label: string) => {
    void confirm({
      title: `${label}?`,
      description: `"${consignmentNumber}" moves on. Posting its customs declaration clears it.`,
      confirmLabel: label,
      onConfirm: () => statusMutation.mutateAsync({ id: consignment.id, status: next }),
    });
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        permission={LE_IMPORT_CONSIGNMENTS.edit}
        startAdornment={<Pencil className="size-4" />}
        onClick={editDialog.open}
      >
        Edit
      </Button>
      {status === PLANNED && (
        <Button
          size="sm"
          variant="outline"
          permission={LE_IMPORT_CONSIGNMENTS.edit}
          startAdornment={<Truck className="size-4" />}
          onClick={() => moveTo(IN_TRANSIT, 'Mark In Transit')}
        >
          Mark In Transit
        </Button>
      )}
      {(status === PLANNED || status === IN_TRANSIT) && (
        <Button
          size="sm"
          variant="outline"
          permission={LE_IMPORT_CONSIGNMENTS.edit}
          startAdornment={<Landmark className="size-4" />}
          onClick={() => moveTo(ImportConsignmentStatusValues.AT_CUSTOMS, 'Mark At Customs')}
        >
          Mark At Customs
        </Button>
      )}
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title="Edit Import"
        description="The duty is worked out again for the new terms and arrival."
        content={(close) => <EditImportConsignmentForm consignment={consignment} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
