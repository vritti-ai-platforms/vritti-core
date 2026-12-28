import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { enteredUnitPrice, pricedPerSymbol } from '@/schemas/batch-size';
import {
  enteredScales,
  priceScalesPayload,
  type SupplierItemPriceRow,
  type UpdateSupplierItemPriceFormData,
  updateSupplierItemPriceSchema,
} from '@/schemas/suppliers';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { isPriceInForce } from '@/utils/supplierPrice';
import type { UseUpdatePrice } from '../types';
import { priceScalesSection } from './priceScalesSection';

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
  price: EditablePrice;
  // the code that lets a price in force change beyond its end date; without it (or its grant) only the end date does
  inForcePermission?: string;
  // removing the price, beside the dialog's actions
  deleteAction?: React.ReactNode;
  onSuccess: () => void;
  onCancel: () => void;
}

// What editing a price reads: a price row's, or a timeline bar's price
export type EditablePrice = Pick<
  SupplierItemPriceRow,
  'id' | 'unitPrice' | 'contentPrice' | 'mrpId' | 'schemeBuyQty' | 'schemeFreeQty' | 'scales' | 'validFrom' | 'validTo'
>;

export const EditPriceDialog: React.FC<EditPriceDialogProps> = ({
  useUpdatePrice,
  mrpPermission,
  supplierId,
  itemId,
  inventoryItemId,
  uomId,
  currencyCodes,
  price,
  inForcePermission,
  deleteAction,
  onSuccess,
  onCancel,
}) => {
  const inForce = isPriceInForce(price, isoTodayDate(useWorkspaceTimeZone()));
  const mayChangeInForce = usePermission(inForcePermission).available && !!inForcePermission;
  // only its end date changes once it has taken effect, unless the user may change a price in force
  const endOnly = inForce && !mayChangeInForce;
  const form = useForm<UpdateSupplierItemPriceFormData>({
    resolver: zodResolver(updateSupplierItemPriceSchema),
    defaultValues: {
      ...enteredUnitPrice(price),
      mrpId: price.mrpId ?? undefined,
      schemeBuyQty: price.schemeBuyQty ?? undefined,
      schemeFreeQty: price.schemeFreeQty ?? undefined,
      scales: enteredScales(price.scales),
      validTo: price.validTo ?? '',
    },
  });
  const scales = useFieldArray({ control: form.control, name: 'scales', keyName: '_key' });
  const unitPrice = useWatch({ control: form.control, name: 'unitPrice' });
  const batchUnit = useBatchUnit(inventoryItemId);
  const pricedByContent = useWatch({ control: form.control, name: 'pricedByContent' });
  const pricedPer = pricedPerSymbol(batchUnit, pricedByContent, undefined);
  const priceLabel = pricedPer ? `Price per ${pricedPer}` : 'Unit Price';
  const currency = unitPrice ? unitPrice.currency : price.unitPrice.currency;

  const updateMutation = useUpdatePrice(supplierId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        priceId: price.id,
        data: endOnly
          ? { validTo: data.validTo || null }
          : {
              unitPrice: data.unitPrice,
              pricedByContent: data.pricedByContent,
              schemeBuyQty: data.schemeBuyQty ?? null,
              schemeFreeQty: data.schemeFreeQty ?? null,
              scales: priceScalesPayload(data.scales, currency),
              validTo: data.validTo || null,
            },
      })}
    >
      {endOnly && (
        <Alert
          variant="info"
          title="Price in force"
          description="This price has taken effect, so only its end date can change. Add a new price to change the terms."
        />
      )}
      {inForce && !endOnly && (
        <Alert
          variant="warning"
          title="Price in force"
          description="This price has taken effect. Changing it also changes what it says for the days already past."
        />
      )}
      <FormSection title="Price" contentClassName="block">
        <div className="flex flex-col gap-4">
          {pricedByContentField(batchUnit, { disabled: endOnly })}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CurrencyField
              name="unitPrice"
              label={priceLabel}
              currencies={price.mrpId ? [price.unitPrice.currency] : currencyCodes}
              disabled={endOnly}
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
          <DatePicker name="validTo" label="Valid To" minDate={parseISO(price.validFrom)} clearable />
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
            disabled={endOnly}
          />
          <TextField
            name="schemeFreeQty"
            label="Free Qty"
            type="number"
            integer
            positive
            placeholder="e.g. 1"
            disabled={endOnly}
          />
        </div>
      </FormSection>
      {priceScalesSection({
        rows: scales.fields,
        onAdd: () => scales.append({ fromQty: null, unitPrice: undefined }),
        onRemove: scales.remove,
        currencyCode: currency,
        priceLabel,
        disabled: endOnly,
      })}
      <DialogActions>
        {deleteAction && <div className="me-auto">{deleteAction}</div>}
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
