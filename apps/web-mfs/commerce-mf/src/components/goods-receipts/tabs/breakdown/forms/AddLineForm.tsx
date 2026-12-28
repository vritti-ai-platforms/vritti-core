import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { buildGoodsReceiptLineSchema, type GoodsReceiptLineFormData } from '@/schemas/goods-receipts';
import { type InventoryTracking, InventoryTrackingValues } from '@/schemas/inventory-items';
import { LocationRoleValues } from '@/schemas/locations';
import { LocationSelector } from '@/selectors/location';
import type { GoodsReceiptsBinding } from '../../../bindings';

interface AddLineFormProps {
  binding: GoodsReceiptsBinding;
  goodsReceiptId: string;
  itemId: string;
  inventoryItemId: string;
  goodsReceiptLotId: string | null;
  tracking: InventoryTracking;
  decimals: number;
  // Counted in pieces but received in another unit, so its pieces are asked for and its quantity follows from the batch
  byPieces: boolean;
  undistributedQty: number;
  onSuccess: () => void;
  onCancel: () => void;
}

// Puts part of the item's accepted quantity away at a storage location, up to what is still undistributed
export const AddLineForm: React.FC<AddLineFormProps> = ({
  binding,
  goodsReceiptId,
  itemId,
  inventoryItemId,
  goodsReceiptLotId,
  tracking,
  decimals,
  byPieces,
  undistributedQty,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const isSerialTracked =
    tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL;
  const schema = useMemo(
    () => buildGoodsReceiptLineSchema({ decimals, byPieces, max: undistributedQty }),
    [decimals, byPieces, undistributedQty],
  );
  const form = useForm<GoodsReceiptLineFormData>({
    resolver: zodResolver(schema),
    defaultValues: { quantity: 0 },
  });
  const mutation = binding.useAddLine(goodsReceiptId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        goodsReceiptLotId,
        locationId: data.locationId,
        ...(byPieces ? { pieces: data.pieces } : { quantity: data.quantity }),
      })}
    >
      <LocationSelector
        name="locationId"
        label="Location"
        placeholder="Select location"
        roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
        inventoryItemId={inventoryItemId}
        excludeUsedOnGoodsReceiptItemId={itemId}
        goodsReceiptLotId={goodsReceiptLotId ?? undefined}
      />
      {byPieces ? (
        <TextField name="pieces" label="Pieces" type="number" positive integer />
      ) : (
        <TextField
          name="quantity"
          label="Quantity"
          type="number"
          positive
          decimals={decimals}
          max={undistributedQty}
          description={
            isSerialTracked
              ? 'The line is balanced once this many serials have been added.'
              : `${fmt.number(undistributedQty).primary} still to put away`
          }
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit">Add Line</Button>
      </DialogActions>
    </Form>
  );
};
