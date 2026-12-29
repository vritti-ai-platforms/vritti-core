import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { deliveryLimitFields } from '@/components/suppliers/deliveryLimitFields';
import { PURCHASE_INVOICE_MATCHING_OPTIONS, PurchaseInvoicingValues } from '@/schemas/purchase-controls';
import {
  type PurchaseOrderDetail,
  type PurchaseOrderItemControlsFormData,
  type PurchaseOrderItemData,
  purchaseOrderItemControlsSchema,
} from '@/schemas/purchase-orders';
import type { PurchaseOrdersBinding } from '../../../bindings';
import { isSentOrder } from '../lineControls';

const NOT_SENT_TIP = 'The order is not sent yet';

interface PurchaseOrderItemControlsDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  item: PurchaseOrderItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

// How one order line is delivered and invoiced: how far its delivery may stray, whether more goods or more invoices of
// it are expected, and what its invoice is matched to
export const PurchaseOrderItemControlsDialog: React.FC<PurchaseOrderItemControlsDialogProps> = ({
  binding,
  purchaseOrder,
  item,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PurchaseOrderItemControlsFormData>({
    resolver: zodResolver(purchaseOrderItemControlsSchema),
    defaultValues: {
      underDeliveryTolerancePct: item.underDeliveryTolerancePct,
      overDeliveryTolerancePct: item.overDeliveryTolerancePct,
      unlimitedOverDelivery: item.unlimitedOverDelivery,
      invoiceMatching: item.invoiceMatching,
      deliveryCompleted: item.deliveryCompleted,
      finalInvoice: item.finalInvoice,
    },
  });
  const mutation = binding.useSetItemControls({ onSuccess });
  const unlimitedOverDelivery = useWatch({ control: form.control, name: 'unlimitedOverDelivery' });
  const isSent = isSentOrder(purchaseOrder);
  const billedBySupplier = item.invoicing === PurchaseInvoicingValues.SUPPLIER_INVOICE;

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        itemId: item.id,
        ...data,
        overDeliveryTolerancePct: data.unlimitedOverDelivery ? 0 : data.overDeliveryTolerancePct,
      })}
    >
      <FormSection title="Delivery">
        {deliveryLimitFields({ unlimited: unlimitedOverDelivery })}
        <Switch
          name="deliveryCompleted"
          label="Delivery Completed"
          disabled={!isSent}
          disabledTip={NOT_SENT_TIP}
          description="No more goods are expected; what still comes can be received"
        />
      </FormSection>
      <FormSection title="Invoice">
        <Select
          name="invoiceMatching"
          label="Match Invoice To"
          options={PURCHASE_INVOICE_MATCHING_OPTIONS}
          disabled={!billedBySupplier}
          disabledTip="Only a supplier invoice sent apart from the goods is matched"
          description="Matched to the order, the invoice can be entered before the goods come"
        />
        <Switch
          name="finalInvoice"
          label="Final Invoice"
          disabled={!isSent}
          disabledTip={NOT_SENT_TIP}
          description="No more invoices are expected for this line"
        />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
