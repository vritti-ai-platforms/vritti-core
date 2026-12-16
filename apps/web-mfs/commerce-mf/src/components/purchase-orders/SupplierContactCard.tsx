import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Contact, Pencil } from 'lucide-react';
import type React from 'react';
import { type PurchaseOrderDetail, PurchaseOrderStatusValues } from '@/schemas/purchase-orders';
import type { PurchaseOrdersBinding } from './bindings';
import { UpdateSupplierContactDialog } from './forms/UpdateSupplierContactDialog';
import { OTHER_GROUP_ORDER_TIP } from './otherGroup';

interface SupplierContactCardProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
}

// Whom and where the order goes to, as it was copied from the supplier's terms; changed while it is a draft
export const SupplierContactCard: React.FC<SupplierContactCardProps> = ({ binding, purchaseOrder }) => {
  const { permissions, receiveOnly = false } = binding;
  const editDialog = useDialog();
  const isOtherGroup = !purchaseOrder.isCallersGroup;
  const isDraft = purchaseOrder.status === PurchaseOrderStatusValues.DRAFT;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <CardTitle>Supplier Contact</CardTitle>
        {!receiveOnly && (
          <Button
            variant="outline"
            size="sm"
            permission={permissions.edit}
            startAdornment={<Pencil className="size-4" />}
            onClick={editDialog.open}
            disabled={isOtherGroup || !isDraft}
            disabledTip={isOtherGroup ? OTHER_GROUP_ORDER_TIP : 'Only a draft purchase order can change its contact.'}
          >
            Edit
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-6">
          <DetailField label="Order Person" type="string" value={purchaseOrder.orderContactName} />
          <DetailField label="Order Email" type="string" value={purchaseOrder.orderEmail} />
          <DetailField label="Order Phone" type="string" value={purchaseOrder.orderPhone} />
          <DetailField label="Order Address" type="address" value={purchaseOrder.orderAddress} />
        </div>
      </CardContent>
      <Dialog
        handle={editDialog}
        icon={Contact}
        title="Edit Supplier Contact"
        description={`Pick whom and where ${purchaseOrder.poNumber} goes to at ${purchaseOrder.supplierName}. Fields left empty stay as they are.`}
        content={(close) => (
          <UpdateSupplierContactDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </Card>
  );
};
