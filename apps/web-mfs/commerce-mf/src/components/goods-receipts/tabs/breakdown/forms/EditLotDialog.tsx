import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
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
import {
  buildGoodsReceiptLotSchema,
  type GoodsReceiptLotData,
  type GoodsReceiptLotFormData,
} from '@/schemas/goods-receipts';
import type { GoodsReceiptsBinding } from '../../../bindings';

// The calendar date of a stored lot timestamp, as the date picker takes it
function toDateInput(value: string): string {
  return value.slice(0, 10);
}

interface EditLotFormProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  itemId: string;
  inventoryItemId: string;
  lot: GoodsReceiptLotData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Updates a batch's number, dates and, where the role may set it, its MRP; clearing the MRP removes it
const EditLotForm: React.FC<EditLotFormProps> = ({
  binding,
  goodsReceiptId,
  itemId,
  inventoryItemId,
  lot,
  onSuccess,
  onCancel,
}) => {
  const canSetMrp = usePermission(binding.mrpEditPermission).available;
  const leCurrencyCode = useWorkspaceCurrency();
  const batchUnit = useBatchUnit(inventoryItemId);
  const schema = useMemo(() => buildGoodsReceiptLotSchema(batchUnit), [batchUnit]);
  const form = useForm<GoodsReceiptLotFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      lotNumber: lot.lotNumber,
      manufacturingDate: lot.manufacturingDate && toDateInput(lot.manufacturingDate),
      expiryDate: toDateInput(lot.expiryDate),
      mrp: lot.mrp ?? undefined,
      size: lot.size ? { uomQty: lot.size.uomQty, primaryUomQty: lot.size.primaryUomQty } : undefined,
    },
  });
  const mutation = binding.useUpdateLot(goodsReceiptId, itemId, lot.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        lotNumber: data.lotNumber,
        manufacturingDate: data.manufacturingDate,
        expiryDate: data.expiryDate,
        mrp: canSetMrp ? (data.mrp ?? null) : undefined,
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
        <Button type="submit" loadingText="Saving..." disabled={batchUnit === undefined}>
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditLotDialogProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  itemId: string;
  inventoryItemId: string;
  lot: GoodsReceiptLotData;
  handle: DialogHandle;
}

// The Edit Lot dialog of a lot on a draft receipt
export const EditLotDialog: React.FC<EditLotDialogProps> = ({
  binding,
  goodsReceiptId,
  itemId,
  inventoryItemId,
  lot,
  handle,
}) => (
  <Dialog
    handle={handle}
    icon={PackageCheck}
    title="Edit Lot"
    description={`Update lot ${lot.lotNumber}'s number, dates or MRP.`}
    content={(close) => (
      <EditLotForm
        binding={binding}
        goodsReceiptId={goodsReceiptId}
        itemId={itemId}
        inventoryItemId={inventoryItemId}
        lot={lot}
        onSuccess={close}
        onCancel={close}
      />
    )}
  />
);
