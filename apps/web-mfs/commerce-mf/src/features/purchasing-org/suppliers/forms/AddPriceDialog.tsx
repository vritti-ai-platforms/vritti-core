import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSupplierItemPrice } from '@/hooks/purchasing-org/suppliers';
import {
  type AddSupplierItemPriceFormData,
  type AddSupplierItemPricePayload,
  addSupplierItemPriceSchema,
} from '@/schemas/suppliers';
import { type InventoryItemMrpOption, InventoryItemMrpSelector } from '@/selectors/inventory-item-mrp';
import { SiteSelector } from '@/selectors/site';
import { type PlainSupplierItemOption, SupplierItemSelector } from '@/selectors/supplier-item';

interface AddPriceDialogProps {
  supplierId: string;
  // The supplier's default currency and every currency a price may be in
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  // a gap clicked on the price timeline: its supplier item, site and period
  prefill?: AddPricePrefill;
  onSuccess: () => void;
  onCancel: () => void;
}

export interface AddPricePrefill {
  supplierItemId: string;
  siteId?: string;
  validFrom?: string;
  validTo?: string;
}

// Adds a price of the purchasing organization for one of the supplier's items, for every site or one of them
export const AddPriceDialog: React.FC<AddPriceDialogProps> = ({
  supplierId,
  currencyCode,
  currencyCodes,
  prefill,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddSupplierItemPriceFormData>({
    resolver: zodResolver(addSupplierItemPriceSchema),
    defaultValues: {
      note: '',
      ...(prefill?.supplierItemId ? { supplierItemId: prefill.supplierItemId } : {}),
      ...(prefill?.siteId ? { siteId: prefill.siteId } : {}),
      ...(prefill?.validFrom ? { validFrom: prefill.validFrom } : {}),
      ...(prefill?.validTo ? { validTo: prefill.validTo } : {}),
    },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  // The supplier item picked, whose item and unit its MRP is for
  const itemPicker = useContextState<PlainSupplierItemOption>({});
  const item = itemPicker.selectedOption?.additionals;

  // A price is in one of the supplier's currencies, and its MRP is one printed in that currency
  const currency = useWatch({ control: form.control, name: 'unitPrice' })?.currency ?? currencyCode;
  const mrpPicker = useContextState<InventoryItemMrpOption>({});
  // switching the price's currency drops an MRP printed in another
  const dropMrpInOtherCurrency = (price: CurrencyValue) => {
    if (mrpPicker.selectedOption && mrpPicker.selectedOption.additionals.currencyCode !== price.currency) {
      form.resetField('mrpId');
    }
  };

  const addMutation = useAddSupplierItemPrice(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        itemId: data.supplierItemId,
        data: {
          siteId: data.siteId,
          unitPrice: data.unitPrice as AddSupplierItemPricePayload['unitPrice'],
          mrpId: data.mrpId,
          schemeBuyQty: data.schemeBuyQty ?? undefined,
          schemeFreeQty: data.schemeFreeQty ?? undefined,
          validFrom: data.validFrom,
          validTo: data.validTo,
          note: data.note || undefined,
        },
      })}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormSection title="Price" contentClassName="flex flex-col gap-4">
          <SupplierItemSelector
            name="supplierItemId"
            label="Item"
            mode="plain"
            supplierId={supplierId}
            context={itemPicker}
            onOptionSelect={() => form.resetField('mrpId')}
          />
          <CurrencyField
            name="unitPrice"
            label="Unit Price"
            currencies={currencyCodes}
            defaultCurrencyCode={currencyCode}
            onChange={dropMrpInOtherCurrency}
          />
          {item && (
            <InventoryItemMrpSelector
              key={`${item.inventoryItemId}:${item.uomId}`}
              name="mrpId"
              label="MRP (optional)"
              placeholder="Select MRP"
              inventoryItemId={item.inventoryItemId}
              uomId={item.uomId}
              currencyCode={currency}
              context={mrpPicker}
            />
          )}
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
