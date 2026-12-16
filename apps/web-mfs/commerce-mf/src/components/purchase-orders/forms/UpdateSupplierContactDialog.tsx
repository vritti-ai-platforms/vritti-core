import { addressText } from '@vritti/quantum-ui/address';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { orderContactFields } from '@/components/suppliers/orderContactFields';
import {
  type PurchaseOrderDetail,
  toPurchaseOrderSupplierContactPayload,
  type UpdatePurchaseOrderSupplierContactFormData,
  updatePurchaseOrderSupplierContactSchema,
} from '@/schemas/purchase-orders';
import type { PurchaseOrdersBinding } from '../bindings';

interface UpdateSupplierContactDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes whom and where a draft order goes to, from the supplier's people, emails, phones and addresses; what is left
// unpicked stays as the order has it
export const UpdateSupplierContactDialog: React.FC<UpdateSupplierContactDialogProps> = ({
  binding,
  purchaseOrder,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdatePurchaseOrderSupplierContactFormData>({
    resolver: zodResolver(updatePurchaseOrderSupplierContactSchema),
  });
  const orderPersonId = useWatch({ control: form.control, name: 'orderPersonId' });
  const updateMutation = binding.useUpdateSupplierContact({ onSuccess });
  // The email and phone may be the last person's, so a new person starts them over
  const clearPersonCommunications = () => {
    form.resetField('orderEmailCommunicationId');
    form.resetField('orderPhoneCommunicationId');
  };

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => toPurchaseOrderSupplierContactPayload(purchaseOrder.id, data)}
    >
      {orderContactFields({
        partyId: purchaseOrder.supplierPartyId,
        personId: orderPersonId,
        onPersonChange: clearPersonCommunications,
        current: {
          contactName: purchaseOrder.orderContactName,
          email: purchaseOrder.orderEmail,
          phone: purchaseOrder.orderPhone,
          address: purchaseOrder.orderAddress && addressText(purchaseOrder.orderAddress, { singleLine: true }),
        },
      })}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Contact
        </Button>
      </DialogActions>
    </Form>
  );
};
