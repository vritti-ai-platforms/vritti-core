import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { ExternalLink, FileStack } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PurchaseOrderStatusBadge } from '@/components/purchase-orders/PurchaseOrderStatusBadge';
import { SupplierBillingStatusBadge } from '@/components/supplier-billing/SupplierBillingStatusBadge';
import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import { goodsReceiptStatusConfig } from '@/schemas/goods-receipts';
import { inboundDeliveryStatusConfig } from '@/schemas/inbound-deliveries';
import {
  type PurchaseDetail,
  type PurchaseItemDocument,
  PurchaseItemDocumentTypeValues,
  type PurchaseItemView,
  purchaseItemDocumentTypeConfig,
  purchaseItemDocumentTypeOptions,
} from '@/schemas/purchases';
import {
  stockTransferDocumentTypeConfig,
  stockTransferReceiptLineTypeConfig,
  stockTransferStatusConfig,
} from '@/schemas/stock-transfers';
import {
  type FeaturePaths,
  goodsReceiptPath,
  inboundDeliveryPath,
  purchaseOrderPath,
  stockTransferPath,
} from '@/utils/featurePaths';
import type { PurchasesBinding } from '../bindings';

interface PurchaseItemDocumentsTabProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
}

// A document's status badge, in its own feature's terms
const DocumentStatusBadge = ({ document }: { document: PurchaseItemDocument }) => {
  switch (document.type) {
    case PurchaseItemDocumentTypeValues.PURCHASE_ORDER:
      return <PurchaseOrderStatusBadge status={document.status} />;
    case PurchaseItemDocumentTypeValues.INBOUND_DELIVERY:
      return (
        <Badge variant={inboundDeliveryStatusConfig[document.status].variant}>
          {inboundDeliveryStatusConfig[document.status].label}
        </Badge>
      );
    case PurchaseItemDocumentTypeValues.GOODS_RECEIPT:
      return (
        <Badge variant={goodsReceiptStatusConfig[document.status].variant}>
          {goodsReceiptStatusConfig[document.status].label}
        </Badge>
      );
    case PurchaseItemDocumentTypeValues.SUPPLIER_BILLING:
      return <SupplierBillingStatusBadge status={document.status} />;
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER:
      return (
        <Badge variant={stockTransferStatusConfig[document.status].variant}>
          {stockTransferStatusConfig[document.status].label}
        </Badge>
      );
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER_ISSUE:
      return (
        <Badge variant={stockTransferDocumentTypeConfig[document.status].variant}>
          {stockTransferDocumentTypeConfig[document.status].label}
        </Badge>
      );
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER_RECEIPT:
      return (
        <Badge variant={stockTransferReceiptLineTypeConfig[document.status].variant}>
          {stockTransferReceiptLineTypeConfig[document.status].label}
        </Badge>
      );
  }
};

// Where a document opens in the workspace; undefined when the user can't open it there
function documentPath(
  document: PurchaseItemDocument,
  featurePaths: FeaturePaths,
  invoicePath: SupplierBillingPath,
): string | undefined {
  const { documentId: id, documentNumber } = document;
  switch (document.type) {
    case PurchaseItemDocumentTypeValues.PURCHASE_ORDER:
      return purchaseOrderPath(featurePaths, { id, poNumber: documentNumber });
    case PurchaseItemDocumentTypeValues.INBOUND_DELIVERY:
      return inboundDeliveryPath(featurePaths, { id, deliveryNumber: documentNumber });
    case PurchaseItemDocumentTypeValues.GOODS_RECEIPT:
      return goodsReceiptPath(featurePaths, { id, grNumber: documentNumber });
    case PurchaseItemDocumentTypeValues.SUPPLIER_BILLING:
      return invoicePath(featurePaths, {
        id,
        documentNumber: documentNumber,
        supplierId: document.supplierId,
        supplierName: document.supplierName,
      });
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER:
      return stockTransferPath(featurePaths, { id, transferNumber: documentNumber });
    // An issue and a receipt open on their transfer, which the row does not name
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER_ISSUE:
    case PurchaseItemDocumentTypeValues.STOCK_TRANSFER_RECEIPT:
      return undefined;
  }
}

// The document lines that move the item a page at a time — its PO lines, deliveries, receipts and invoices, and its
// stock transfer lines with their issues and receipts — narrowed
// to one kind by the context bar, each opening in its own feature
export const PurchaseItemDocumentsTab: React.FC<PurchaseItemDocumentsTabProps> = ({ binding, purchase, item }) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const documentsQuery = binding.usePurchaseItemDocumentsTable(purchase.id, item.id);
  const featurePaths = useFeaturePaths();
  const fmt = useFormatters();

  const columns = useMemo<ColumnDef<PurchaseItemDocument>[]>(
    () => [
      {
        accessorKey: 'documentNumber',
        header: 'Document',
        enableSorting: true,
        cell: ({ row }) => <StringCell value={row.original.documentNumber} mono />,
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => purchaseItemDocumentTypeConfig[row.original.type].label,
      },
      { accessorKey: 'supplierName', header: 'Supplier', meta: { grow: true } },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <DocumentStatusBadge document={row.original} />,
      },
      {
        accessorKey: 'date',
        header: 'Date',
        enableSorting: true,
        cell: ({ row }) => <DateCell value={row.original.date} />,
      },
      {
        accessorKey: 'primaryQty',
        header: 'Quantity',
        cell: ({ row }) => <span className="font-mono">{fmt.quantity(row.original.display.primaryQty).primary}</span>,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'open',
                icon: ExternalLink,
                label: `Open ${purchaseItemDocumentTypeConfig[row.original.type].label}`,
                hidden: !documentPath(row.original, featurePaths, binding.invoicePath),
                onClick: () => {
                  const path = documentPath(row.original, featurePaths, binding.invoicePath);
                  if (path) navigate(path);
                },
              },
            ]}
          />
        ),
      },
    ],
    [fmt, navigate, featurePaths, binding.invoicePath],
  );

  const documentsTable = useDataTable({
    columns,
    slug: binding.purchaseItemTableSlug(purchase.id, item.id, 'documents'),
    label: 'document',
    query: documentsQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: binding.purchaseItemTableKeys.documents(purchase.id, item.id) }),
  });

  return (
    <DataTable
      table={documentsTable}
      mode="tab"
      permission={permissions.view}
      contextBar={
        <SelectFilter key="type" name="type" label="Type" options={purchaseItemDocumentTypeOptions} mode="context" />
      }
      searchConfig={{ columns: [{ id: 'documentNumber', label: 'Document Number' }], searchAll: true }}
      filters={[<binding.SupplierFilter key="supplierId" />]}
      emptyStateConfig={{
        icon: FileStack,
        title: 'No documents',
        description: 'Purchase orders, deliveries, receipts and invoices for the item show here once it is ordered.',
      }}
    />
  );
};
