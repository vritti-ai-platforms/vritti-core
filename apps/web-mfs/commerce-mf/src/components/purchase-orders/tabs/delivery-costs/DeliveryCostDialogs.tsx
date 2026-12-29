import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { deliveryCostBillerFields, deliveryCostRuleFields } from '@/components/delivery-costs/deliveryCostFields';
import {
  DELIVERY_COST_CATEGORY_OPTIONS,
  DeliveryCostBillerValues,
  type DeliveryCostCategory,
  DeliveryCostDistributionValues,
  type DeliveryCostPayeeFormData,
  type DeliveryCostReceipt,
  deliveryCostBillerFormValues,
  deliveryCostPayeeSchema,
  deliveryCostRulePayload,
  otherDeliveryCostBiller,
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

// Adds freight, insurance or customs to the order, for every line or for one of them
export const AddDeliveryCostDialog: React.FC<AddDeliveryCostDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PurchaseOrderDeliveryCostFormData>({
    resolver: zodResolver(purchaseOrderDeliveryCostSchema),
    defaultValues: {
      wholeOrder: false,
      distribution: DeliveryCostDistributionValues.BY_VALUE,
      billedBy: DeliveryCostBillerValues.SUPPLIER,
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const lineId = useWatch({ control: form.control, name: 'purchaseOrderItemId' });
  const category = useWatch({ control: form.control, name: 'category' });
  const billedBy = useWatch({ control: form.control, name: 'billedBy' });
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
          payeeSupplierId: otherDeliveryCostBiller(data),
          ...deliveryCostRulePayload(data, purchaseOrder.currencyCode, !!data.purchaseOrderItemId),
        },
      })}
    >
      <Select
        name="category"
        label="Cost"
        placeholder="e.g. Freight"
        options={DELIVERY_COST_CATEGORY_OPTIONS}
        onChange={() => form.resetField('payeeSupplierId')}
      />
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
      {deliveryCostBillerFields({
        category,
        billedBy,
        supplierId: purchaseOrder.supplierId,
        supplierLabel: purchaseOrder.supplierName,
      })}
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

// Changes how a delivery cost on the order is charged or who bills it; it stops following the supplier's terms
export const EditDeliveryCostDialog: React.FC<EditDeliveryCostDialogProps> = ({
  binding,
  purchaseOrder,
  cost,
  onSuccess,
  onCancel,
}) => {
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
      ...deliveryCostBillerFormValues(cost.payeeSupplierId, purchaseOrder.supplierId),
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const forOneLine = cost.purchaseOrderItemId !== null;
  const billedBy = useWatch({ control: form.control, name: 'billedBy' });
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
          payeeSupplierId: otherDeliveryCostBiller(data),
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
      {deliveryCostBillerFields({
        category: cost.category,
        billedBy,
        supplierId: purchaseOrder.supplierId,
        supplierLabel: purchaseOrder.supplierName,
      })}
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
  category: DeliveryCostCategory;
  receipt: DeliveryCostReceipt;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes who bills what a goods receipt took of a delivery cost
export const ChangeReceiptPayeeDialog: React.FC<ChangeReceiptPayeeDialogProps> = ({
  binding,
  purchaseOrder,
  category,
  receipt,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<DeliveryCostPayeeFormData>({
    resolver: zodResolver(deliveryCostPayeeSchema),
    defaultValues: deliveryCostBillerFormValues(receipt.payeeSupplierId, purchaseOrder.supplierId),
  });
  const billedBy = useWatch({ control: form.control, name: 'billedBy' });
  const payeeMutation = binding.useSetDeliveryCostReceiptPayee({ onSuccess });

  return (
    <Form
      form={form}
      mutation={payeeMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: purchaseOrder.id,
        receiptId: receipt.id,
        payeeSupplierId: otherDeliveryCostBiller(data) ?? purchaseOrder.supplierId,
      })}
    >
      {deliveryCostBillerFields({
        category,
        billedBy,
        supplierId: purchaseOrder.supplierId,
        supplierLabel: purchaseOrder.supplierName,
      })}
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
