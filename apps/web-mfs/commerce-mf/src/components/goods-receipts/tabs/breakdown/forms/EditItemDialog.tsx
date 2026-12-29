import { Button } from '@vritti/quantum-ui/Button';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import type { DialogHandle } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackageCheck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import {
  buildUpdateGoodsReceiptItemSchema,
  type GoodsReceiptItemData,
  RECEIPT_DELIVERY_COMPLETION_OPTIONS,
  type UpdateGoodsReceiptItemFormData,
} from '@/schemas/goods-receipts';
import type { GoodsReceiptsBinding } from '../../../bindings';
import { PurchaseOrderLineCounts } from './PurchaseOrderLineCounts';

interface EditItemFormProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  item: GoodsReceiptItemData;
  shipped: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}

// Recounts an item: what was received of its purchase order line, what of it was rejected and whether that completes the
// delivery — or, from another of our sites, what of it was lost or damaged on its way and is written off
const EditItemForm: React.FC<EditItemFormProps> = ({ binding, goodsReceiptId, item, shipped, onSuccess, onCancel }) => {
  const schema = useMemo(() => buildUpdateGoodsReceiptItemSchema({ decimals: item.uomDecimals }), [item.uomDecimals]);
  const form = useForm<UpdateGoodsReceiptItemFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      receivedQty: item.receivedQty,
      rejectedQuantity: item.rejectedQuantity,
      writtenOffQuantity: item.writtenOffQuantity,
      deliveryCompletion: item.deliveryCompletion,
    },
  });
  const mutation = binding.useUpdateItem(goodsReceiptId, item.id, { onSuccess });

  return (
    <Form form={form} mutation={mutation} onCancel={onCancel}>
      <PurchaseOrderLineCounts
        uomSymbol={item.uomSymbol}
        orderedQty={item.orderedQty}
        expectedFreeQty={item.expectedFreeQty}
        alreadyReceivedQty={item.alreadyReceivedQty}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField
          name="receivedQty"
          label="Received"
          description="Paid and free goods together"
          type="number"
          decimals={item.uomDecimals}
          positive
        />
        {shipped ? (
          <TextField
            name="writtenOffQuantity"
            label="Written Off"
            description="Part that was lost or damaged on the way; it is written off when you post"
            type="number"
            decimals={item.uomDecimals}
          />
        ) : (
          <TextField
            name="rejectedQuantity"
            label="Rejected"
            description="Part of the received goods that arrived damaged or unusable"
            type="number"
            decimals={item.uomDecimals}
          />
        )}
      </div>
      {!shipped && (
        <Select
          name="deliveryCompletion"
          label="Is This Delivery Complete?"
          options={RECEIPT_DELIVERY_COMPLETION_OPTIONS}
          description="Automatic completes it once everything ordered has come, less the short delivery accepted"
        />
      )}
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

interface EditItemDialogProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  item: GoodsReceiptItemData;
  shipped: boolean;
  handle: DialogHandle;
}

// The Edit Item dialog of a draft receipt
export const EditItemDialog: React.FC<EditItemDialogProps> = ({ binding, goodsReceiptId, item, shipped, handle }) => (
  <Dialog
    handle={handle}
    icon={PackageCheck}
    title="Edit Item"
    description={`Recount ${item.inventoryItemName} against its purchase order line.`}
    content={(close) => (
      <EditItemForm
        binding={binding}
        goodsReceiptId={goodsReceiptId}
        item={item}
        shipped={shipped}
        onSuccess={close}
        onCancel={close}
      />
    )}
  />
);
