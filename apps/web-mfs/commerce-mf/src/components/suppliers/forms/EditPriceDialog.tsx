import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  type SupplierItemPriceRow,
  type UpdateSupplierItemPriceFormData,
  updateSupplierItemPriceSchema,
} from '@/schemas/suppliers';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { isPriceInForce } from '@/utils/supplierPrice';
import type { UseUpdatePrice } from '../types';

interface EditPriceDialogProps {
  // The workspace's price update, and the permission that shows the MRP
  useUpdatePrice: UseUpdatePrice;
  mrpPermission: string;
  supplierId: string;
  itemId: string;
  inventoryItemId: string;
  uomId: string;
  // Every currency the supplier trades in; the price starts in its own
  currencyCodes: CurrencyCode[];
  price: SupplierItemPriceRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditPriceDialog: React.FC<EditPriceDialogProps> = ({
  useUpdatePrice,
  mrpPermission,
  supplierId,
  itemId,
  inventoryItemId,
  uomId,
  currencyCodes,
  price,
  onSuccess,
  onCancel,
}) => {
  const inForce = isPriceInForce(price, isoTodayDate(useWorkspaceTimeZone()));
  const form = useForm<UpdateSupplierItemPriceFormData>({
    resolver: zodResolver(updateSupplierItemPriceSchema),
    defaultValues: {
      unitPrice: price.unitPrice,
      mrpId: price.mrpId ?? undefined,
      schemeBuyQty: price.schemeBuyQty ?? undefined,
      schemeFreeQty: price.schemeFreeQty ?? undefined,
      validTo: price.validTo ?? '',
    },
  });

  const updateMutation = useUpdatePrice(supplierId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        priceId: price.id,
        data: inForce
          ? { validTo: data.validTo || null }
          : {
              unitPrice: data.unitPrice,
              schemeBuyQty: data.schemeBuyQty ?? null,
              schemeFreeQty: data.schemeFreeQty ?? null,
              validTo: data.validTo || null,
            },
      })}
    >
      {inForce && (
        <Alert
          variant="info"
          title="Price in force"
          description="This price has taken effect, so only its end date can change. Add a new price to change the terms."
        />
      )}
      <FormSection title="Price" contentClassName="block">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CurrencyField
              name="unitPrice"
              label="Unit Price"
              currencies={price.mrpId ? [price.unitPrice.currency] : currencyCodes}
              disabled={inForce}
            />
            <InventoryItemMrpSelector
              name="mrpId"
              permission={mrpPermission}
              label="MRP"
              placeholder="Any MRP"
              inventoryItemId={inventoryItemId}
              uomId={uomId}
              currencyCode={price.unitPrice.currency}
              disabled
              disabledTip="Add a new price for another MRP"
            />
          </div>
          <DatePicker name="validTo" label="Valid To (optional)" minDate={parseISO(price.validFrom)} clearable />
        </div>
      </FormSection>
      <FormSection title="Free Goods Scheme" contentClassName="block">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField
            name="schemeBuyQty"
            label="Buy Qty"
            type="number"
            integer
            positive
            placeholder="e.g. 9"
            disabled={inForce}
          />
          <TextField
            name="schemeFreeQty"
            label="Free Qty"
            type="number"
            integer
            positive
            placeholder="e.g. 1"
            disabled={inForce}
          />
        </div>
      </FormSection>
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
