import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { deliveryCostRuleFields } from '@/components/delivery-costs/deliveryCostFields';
import {
  DELIVERY_COST_CATEGORY_OPTIONS,
  DeliveryCostDistributionValues,
  type DeliveryCostPayeeFormData,
  type DeliveryCostReceipt,
  deliveryCostPayeeSchema,
  deliveryCostRulePayload,
  type PurchaseOrderDeliveryCost,
  type PurchaseOrderDeliveryCostFormData,
  purchaseOrderDeliveryCostSchema,
} from '@/schemas/delivery-costs';
import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import { PurchaseOrderItemSelector } from '@/selectors/purchase-order-item';
import type { PurchaseOrdersBinding } from '../../bindings';

interface AddDeliveryCostDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds freight or customs to the order, for every line or for one of them
export const AddDeliveryCostDialog: React.FC<AddDeliveryCostDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const { Selector: SupplierSelector } = binding.suppliers;
  const form = useForm<PurchaseOrderDeliveryCostFormData>({
    resolver: zodResolver(purchaseOrderDeliveryCostSchema),
    defaultValues: {
      wholeOrder: false,
      distribution: DeliveryCostDistributionValues.BY_VALUE,
      payeeSupplierId: purchaseOrder.supplierId,
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const lineId = useWatch({ control: form.control, name: 'purchaseOrderItemId' });
  const addMutation = binding.useAddDeliveryCost({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        data: {
          category: data.category,
          purchaseOrderItemId: data.purchaseOrderItemId,
          payeeSupplierId: data.payeeSupplierId,
          ...deliveryCostRulePayload(data, purchaseOrder.currencyCode, !!data.purchaseOrderItemId),
        },
      })}
    >
      <Select name="category" label="Cost" placeholder="Freight or customs" options={DELIVERY_COST_CATEGORY_OPTIONS} />
      <PurchaseOrderItemSelector
        name="purchaseOrderItemId"
        label="Line"
        placeholder="Every line of the order"
        purchaseOrderId={purchaseOrder.id}
        clearable
        onChange={() => form.setValue('wholeOrder', false)}
      />
      {deliveryCostRuleFields({
        calculation,
        wholeOrder,
        forOneItem: !!lineId,
        currencyCode: purchaseOrder.currencyCode,
      })}
      <SupplierSelector name="payeeSupplierId" label="Paid To" clearable={false} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Delivery Cost
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditDeliveryCostDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  cost: PurchaseOrderDeliveryCost;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how a delivery cost on the order is charged or who is paid it; it stops following the supplier's terms
export const EditDeliveryCostDialog: React.FC<EditDeliveryCostDialogProps> = ({
  binding,
  purchaseOrder,
  cost,
  onSuccess,
  onCancel,
}) => {
  const { Selector: SupplierSelector } = binding.suppliers;
  const form = useForm<PurchaseOrderDeliveryCostFormData>({
    resolver: zodResolver(purchaseOrderDeliveryCostSchema),
    defaultValues: {
      category: cost.category,
      calculation: cost.calculation,
      wholeOrder: cost.wholeOrder,
      distribution: cost.distribution === null ? DeliveryCostDistributionValues.BY_VALUE : cost.distribution,
      ...(cost.amount ? { amount: cost.amount } : {}),
      ...(cost.percent === null ? {} : { percent: cost.percent }),
      ...(cost.uomId ? { uomId: cost.uomId } : {}),
      payeeSupplierId: cost.payeeSupplierId,
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const forOneLine = cost.purchaseOrderItemId !== null;
  const updateMutation = binding.useUpdateDeliveryCost({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        costId: cost.id,
        data: {
          payeeSupplierId: data.payeeSupplierId,
          ...deliveryCostRulePayload(data, purchaseOrder.currencyCode, forOneLine),
        },
      })}
    >
      {deliveryCostRuleFields({
        calculation,
        wholeOrder,
        forOneItem: forOneLine,
        currencyCode: purchaseOrder.currencyCode,
      })}
      <SupplierSelector name="payeeSupplierId" label="Paid To" clearable={false} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};

interface ChangeReceiptPayeeDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  receipt: DeliveryCostReceipt;
  onSuccess: () => void;
  onCancel: () => void;
}

// Names another supplier as who is paid what a goods receipt took of a delivery cost
export const ChangeReceiptPayeeDialog: React.FC<ChangeReceiptPayeeDialogProps> = ({
  binding,
  purchaseOrder,
  receipt,
  onSuccess,
  onCancel,
}) => {
  const { Selector: SupplierSelector } = binding.suppliers;
  const form = useForm<DeliveryCostPayeeFormData>({
    resolver: zodResolver(deliveryCostPayeeSchema),
    defaultValues: { payeeSupplierId: receipt.payeeSupplierId },
  });
  const payeeMutation = binding.useSetDeliveryCostReceiptPayee({ onSuccess });

  return (
    <Form
      form={form}
      mutation={payeeMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        receiptId: receipt.id,
        payeeSupplierId: data.payeeSupplierId,
      })}
    >
      <SupplierSelector name="payeeSupplierId" label="Paid To" clearable={false} />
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
