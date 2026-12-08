import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { ExternalLink, FileStack } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SupplierBillingStatusBadge } from '@/components/supplier-billing/SupplierBillingStatusBadge';
import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import { goodsReceiptStatusConfig } from '@/schemas/goods-receipts';
import { inboundDeliveryStatusConfig } from '@/schemas/inbound-deliveries';
import { purchaseOrderStatusConfig } from '@/schemas/purchase-orders';
import type { PurchaseDetail, PurchaseSupplierDocuments } from '@/schemas/purchases';
import { type FeaturePaths, goodsReceiptPath, inboundDeliveryPath, purchaseOrderPath } from '@/utils/featurePaths';
import type { PurchasesBinding } from '../../bindings';
import { purchaseInvoicePath } from '../../documentPaths';
import { PurchaseSupplierCard } from './PurchaseSupplierCard';

interface PurchaseDocumentsTabProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

interface DocumentRow {
  id: string;
  number: string;
  type: string;
  supplierName: string;
  status: React.ReactNode;
  path: string | undefined;
}

// Every document the purchase's suppliers created, one row each: orders, deliveries, receipts, then invoices
function documentRows(
  groups: PurchaseSupplierDocuments[],
  featurePaths: FeaturePaths,
  invoicePath: SupplierBillingPath,
): DocumentRow[] {
  return groups.flatMap(({ supplierId, supplierName, documents }) => [
    ...documents.purchaseOrders.map((order) => ({
      id: order.id,
      number: order.poNumber,
      type: 'Purchase Order',
      supplierName,
      status: (
        <Badge variant={purchaseOrderStatusConfig[order.status].variant}>
          {purchaseOrderStatusConfig[order.status].label}
        </Badge>
      ),
      path: purchaseOrderPath(featurePaths, order),
    })),
    ...documents.deliveries.map((delivery) => ({
      id: delivery.id,
      number: delivery.deliveryNumber,
      type: 'Inbound Delivery',
      supplierName,
      status: (
        <Badge variant={inboundDeliveryStatusConfig[delivery.status].variant}>
          {inboundDeliveryStatusConfig[delivery.status].label}
        </Badge>
      ),
      path: inboundDeliveryPath(featurePaths, delivery),
    })),
    ...documents.receipts.map((receipt) => ({
      id: receipt.id,
      number: receipt.grNumber,
      type: 'Goods Receipt',
      supplierName,
      status: (
        <Badge variant={goodsReceiptStatusConfig[receipt.status].variant}>
          {goodsReceiptStatusConfig[receipt.status].label}
        </Badge>
      ),
      path: goodsReceiptPath(featurePaths, receipt),
    })),
    ...documents.invoices.map((invoice) => ({
      id: invoice.id,
      number: invoice.documentNumber,
      type: invoice.isReceiveWithInvoice ? 'Receive with Invoice' : 'Supplier Invoice',
      supplierName,
      status: (
        <span className="flex items-center gap-1.5">
          <SupplierBillingStatusBadge status={invoice.status} />
          {invoice.openHoldCount > 0 && (
            <Badge variant="warning">{pluralize('hold', invoice.openHoldCount, true)}</Badge>
          )}
        </span>
      ),
      path: purchaseInvoicePath(featurePaths, invoicePath, invoice, { supplierId, supplierName }),
    })),
  ]);
}

// Each supplier of the purchase with the POs its allocations are on and how far it got, then every supplier's documents
// in one list, each opening in its own feature
export const PurchaseDocumentsTab: React.FC<PurchaseDocumentsTabProps> = ({ binding, purchase }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const documentsQuery = binding.usePurchaseDocuments(purchase.id);
  const suppliersQuery = binding.usePurchaseSuppliers(purchase.id);
  const rows = useMemo(
    () => documentRows(documentsQuery.data ?? [], featurePaths, binding.invoicePath),
    [documentsQuery.data, featurePaths, binding.invoicePath],
  );

  const columns = useMemo<ColumnDef<DocumentRow>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Document',
        cell: ({ row }) => <StringCell value={row.original.number} mono />,
      },
      { accessorKey: 'type', header: 'Type' },
      { accessorKey: 'supplierName', header: 'Supplier', meta: { grow: true } },
      { id: 'status', header: 'Status', cell: ({ row }) => row.original.status },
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
                label: 'Open',
                hidden: !row.original.path,
                onClick: () => row.original.path && navigate(row.original.path),
              },
            ]}
          />
        ),
      },
    ],
    [navigate],
  );

  const documentsTable = useDataTable({
    columns,
    query: { data: { result: rows, count: rows.length }, isLoading: documentsQuery.isLoading },
    slug: 'commerce-purchase-documents',
    label: 'document',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-4">
      {suppliersQuery.isLoading ? (
        <Skeleton className="h-36 w-full rounded-xl" />
      ) : (
        (suppliersQuery.data ?? []).map((supplier) => (
          <PurchaseSupplierCard key={supplier.supplierId} supplier={supplier} />
        ))
      )}
      <DataTable
        table={documentsTable}
        mode="tab"
        permission={binding.permissions.view}
        emptyStateConfig={{
          icon: FileStack,
          title: 'No documents yet',
          description: 'Purchase orders, deliveries, receipts and invoices appear here as released items are ordered.',
        }}
      />
    </div>
  );
};
