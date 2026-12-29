import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { Boxes, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useImportConsignmentLines, useRemoveImportDelivery } from '@/hooks/legal-entity/import-consignments';
import {
  type ImportConsignment,
  type ImportConsignmentLine,
  ImportConsignmentStatusValues,
} from '@/schemas/import-consignments';
import { inboundDeliveryPath } from '@/utils/featurePaths';
import { AddImportDeliveriesForm } from '../forms/AddImportDeliveriesForm';
import { EditImportLineForm } from '../forms/EditImportLineForm';

const CLEARED_TIP = 'Customs assessed the goods it carries, so they stay as they are.';

interface GoodsTabProps {
  consignment: ImportConsignment;
}

// The goods a consignment carries, delivery by delivery, with what each is declared as
export const GoodsTab: React.FC<GoodsTabProps> = ({ consignment }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const fmt = useFormatters();
  const linesQuery = useImportConsignmentLines(consignment.id);
  const addDialog = useDialog();
  const editDialog = useDataDialog<ImportConsignmentLine>();
  const removeMutation = useRemoveImportDelivery();
  const isCleared = consignment.status === ImportConsignmentStatusValues.CLEARED;
  const isLastDelivery = consignment.deliveryNumbers.length === 1;
  const openEdit = editDialog.open;
  const removeDelivery = removeMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ImportConsignmentLine>[]>(() => {
    const quantity = (value: number, line: ImportConsignmentLine) => (
      <span className="font-mono">
        {fmt.number(value).primary} {line.uomSymbol}
      </span>
    );
    return [
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        meta: { grow: true },
      },
      {
        accessorKey: 'deliveryNumber',
        header: 'Delivery',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <StringCell value={row.original.deliveryNumber} mono />
            <span className="text-xs text-muted-foreground">
              {row.original.supplierName} · {row.original.poNumber}
            </span>
          </div>
        ),
      },
      { accessorKey: 'quantity', header: 'Quantity', cell: ({ row }) => quantity(row.original.quantity, row.original) },
      {
        accessorKey: 'receivedQuantity',
        header: 'Received',
        cell: ({ row }) => quantity(row.original.receivedQuantity, row.original),
      },
      {
        accessorKey: 'commodityCode',
        header: 'Commodity Code',
        cell: ({ row }) => <StringCell value={row.original.commodityCode} mono />,
      },
      {
        accessorKey: 'originCountryCode',
        header: 'Made In',
        cell: ({ row }) => (
          <StringCell
            value={
              row.original.originCountryCode &&
              `${countryFlag(row.original.originCountryCode)} ${row.original.originCountryCode}`
            }
          />
        ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const line = row.original;
          const path = inboundDeliveryPath(featurePaths, {
            id: line.inboundDeliveryId,
            deliveryNumber: line.deliveryNumber,
          });
          return (
            <RowActions
              actions={[
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: LE_IMPORT_CONSIGNMENTS.edit,
                  onClick: () => openEdit(line),
                },
                {
                  id: 'delivery',
                  icon: Eye,
                  label: 'View Delivery',
                  hidden: !path,
                  onClick: () => path && navigate(path),
                },
                {
                  id: 'remove',
                  icon: Trash2,
                  label: 'Take Delivery Off',
                  variant: 'destructive',
                  permission: LE_IMPORT_CONSIGNMENTS.edit,
                  disabled: isCleared || isLastDelivery || line.receivedQuantity > 0,
                  disabledTip: isCleared
                    ? CLEARED_TIP
                    : isLastDelivery
                      ? 'It is the only delivery; delete the import instead.'
                      : 'Goods of it were received with the costs of this import.',
                  confirm: {
                    title: `Take ${line.deliveryNumber} off?`,
                    description: 'All its goods leave this import. The delivery itself stays.',
                    confirmLabel: 'Take Off',
                    variant: 'destructive',
                  },
                  onClick: () =>
                    removeDelivery({ consignmentId: consignment.id, inboundDeliveryId: line.inboundDeliveryId }),
                },
              ]}
            />
          );
        },
      },
    ];
  }, [fmt, featurePaths, navigate, openEdit, removeDelivery, consignment.id, isCleared, isLastDelivery]);

  const lines = linesQuery.data;
  const linesTable = useDataTable({
    columns,
    query: {
      data: lines && { result: lines, count: lines.length },
      isLoading: linesQuery.isLoading,
      isFetching: linesQuery.isFetching,
    },
    slug: 'commerce-le-import-consignment-lines',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={LE_IMPORT_CONSIGNMENTS.edit}
      startAdornment={<Plus className="size-4" />}
      disabled={isCleared}
      disabledTip={CLEARED_TIP}
      onClick={addDialog.open}
    >
      Add Deliveries
    </Button>
  );

  return (
    <>
      <DataTable
        table={linesTable}
        mode="tab"
        permission={LE_IMPORT_CONSIGNMENTS.view}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Boxes,
          title: 'No goods',
          description: 'Add the inbound deliveries that travel on this import.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Boxes}
        title="Add Deliveries"
        description={`Deliveries on their way to ${consignment.siteName} that are on no import yet.`}
        content={(close) => <AddImportDeliveriesForm consignment={consignment} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(line) => line.inventoryItemName}
        description="What the goods are declared as decides the duty on them."
        render={(close, line) => (
          <EditImportLineForm consignmentId={consignment.id} line={line} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
