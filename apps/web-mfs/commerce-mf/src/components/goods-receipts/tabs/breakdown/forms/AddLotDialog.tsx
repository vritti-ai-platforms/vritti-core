import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { type DialogHandle, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackageCheck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { batchSizeFields } from '@/components/inventory-items/batchSizeFields';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { buildGoodsReceiptLotSchema, type GoodsReceiptLotFormData } from '@/schemas/goods-receipts';
import type { GoodsReceiptsBinding } from '../../../bindings';

interface AddLotFormProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  itemId: string;
  inventoryItemId: string;
  orderedMrp: CurrencyValue | null;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a batch of the item with its dates and, where the role may set it, its printed MRP in the company's currency,
// starting from the MRP the order line ordered
const AddLotForm: React.FC<AddLotFormProps> = ({
  binding,
  goodsReceiptId,
  itemId,
  inventoryItemId,
  orderedMrp,
  onSuccess,
  onCancel,
}) => {
  const canSetMrp = usePermission(binding.mrpEditPermission).available;
  const leCurrencyCode = useWorkspaceCurrency();
  const batchUnit = useBatchUnit(inventoryItemId);
  const schema = useMemo(() => buildGoodsReceiptLotSchema(batchUnit), [batchUnit]);
  const form = useForm<GoodsReceiptLotFormData>({
    resolver: zodResolver(schema),
    defaultValues: { lotNumber: '', mrp: orderedMrp ?? undefined },
  });
  const mutation = binding.useAddLot(goodsReceiptId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        lotNumber: data.lotNumber,
        manufacturingDate: data.manufacturingDate,
        expiryDate: data.expiryDate,
        mrp: canSetMrp ? data.mrp : undefined,
        size: batchUnit ? data.size : undefined,
      })}
    >
      <TextField name="lotNumber" label="Lot Number" placeholder="e.g. ABC-2026-001" />
      <DatePicker name="manufacturingDate" label="Manufacturing Date" />
      <DatePicker name="expiryDate" label="Expiry Date" />
      <CurrencyField
        name="mrp"
        permission={binding.mrpEditPermission}
        label="MRP"
        description="Printed MRP per primary unit for this batch"
        currencyCode={leCurrencyCode}
      />
      {batchSizeFields(batchUnit)}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" disabled={batchUnit === undefined}>
          Add Lot
        </Button>
      </DialogActions>
    </Form>
  );
};

interface AddLotDialogProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  itemId: string;
  inventoryItemId: string;
  orderedMrp: CurrencyValue | null;
  handle: DialogHandle;
}

// The Add Lot dialog of a lot-tracked item
export const AddLotDialog: React.FC<AddLotDialogProps> = ({
  binding,
  goodsReceiptId,
  itemId,
  inventoryItemId,
  orderedMrp,
  handle,
}) => (
  <Dialog
    handle={handle}
    icon={PackageCheck}
    title="Add Lot"
    description="Add a new lot for this item. Lines under this lot share its lot number, dates and MRP."
    content={(close) => (
      <AddLotForm
        binding={binding}
        goodsReceiptId={goodsReceiptId}
        itemId={itemId}
        inventoryItemId={inventoryItemId}
        orderedMrp={orderedMrp}
        onSuccess={close}
        onCancel={close}
      />
    )}
  />
);
