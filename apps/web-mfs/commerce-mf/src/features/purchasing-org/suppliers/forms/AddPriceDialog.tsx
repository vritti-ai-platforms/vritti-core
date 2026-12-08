import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSupplierItemPrice } from '@/hooks/purchasing-org/suppliers';
import {
  type AddSupplierItemPriceFormData,
  type AddSupplierItemPricePayload,
  addSupplierItemPriceSchema,
} from '@/schemas/suppliers';
import { InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { SiteSelector } from '@/selectors/site';

interface AddPriceDialogProps {
  supplierId: string;
  itemId: string;
  inventoryItemId: string;
  uomId: string;
  // The supplier's default currency and every currency a price may be in
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddPriceDialog: React.FC<AddPriceDialogProps> = ({
  supplierId,
  itemId,
  inventoryItemId,
  uomId,
  currencyCode,
  currencyCodes,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddSupplierItemPriceFormData>({
    resolver: zodResolver(addSupplierItemPriceSchema),
    defaultValues: {
      note: '',
    },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });

  // A price is in one of the supplier's currencies; switching drops an MRP printed in the old one
  const currency = useWatch({ control: form.control, name: 'unitPrice' })?.currency ?? currencyCode;
  const previousCurrency = useRef(currency);
  useEffect(() => {
    if (currency === previousCurrency.current) return;
    previousCurrency.current = currency;
    form.resetField('mrpId');
  }, [currency, form]);

  const addMutation = useAddSupplierItemPrice(supplierId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        siteId: data.siteId,
        unitPrice: data.unitPrice as AddSupplierItemPricePayload['unitPrice'],
        mrpId: data.mrpId,
        schemeBuyQty: data.schemeBuyQty ?? undefined,
        schemeFreeQty: data.schemeFreeQty ?? undefined,
        validFrom: data.validFrom,
        validTo: data.validTo,
        note: data.note || undefined,
      })}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormSection title="Price" contentClassName="flex flex-col gap-4">
          <CurrencyField
            name="unitPrice"
            label="Unit Price"
            currencies={currencyCodes}
            defaultCurrencyCode={currencyCode}
          />
          <InventoryItemMrpSelector
            name="mrpId"
            label="MRP (optional)"
            placeholder="Select MRP"
            inventoryItemId={inventoryItemId}
            uomId={uomId}
            currencyCode={currency}
          />
        </FormSection>

        <div className="flex flex-col gap-6">
          <FormSection title="Site">
            <SiteSelector name="siteId" label="Site (optional)" placeholder="Every site" clearable />
          </FormSection>
          <FormSection title="Validity">
            <DatePicker name="validFrom" label="Valid From" />
            <DatePicker
              name="validTo"
              label="Valid To (optional)"
              minDate={validFrom ? parseISO(validFrom) : undefined}
            />
          </FormSection>
          <FormSection title="Free Goods Scheme">
            <TextField name="schemeBuyQty" label="Buy Qty" type="number" integer positive placeholder="e.g. 9" />
            <TextField name="schemeFreeQty" label="Free Qty" type="number" integer positive placeholder="e.g. 1" />
          </FormSection>
          <FormSection title="Note" contentClassName="block">
            <TextArea name="note" label="Note (optional)" placeholder="e.g. Quotation ref, negotiated terms" />
          </FormSection>
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Price
        </Button>
      </DialogActions>
    </Form>
  );
};
