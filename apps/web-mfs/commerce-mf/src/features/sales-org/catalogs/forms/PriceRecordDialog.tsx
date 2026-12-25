import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateCatalogPriceRecord, useUpdateCatalogPriceRecord } from '@/hooks/sales-org/catalogs';
import {
  type CatalogData,
  type CatalogPriceRecordData,
  type CreateCatalogPriceRecordFormData,
  type CreateCatalogPriceRecordFormInput,
  createCatalogPriceRecordSchema,
  PriceRecordWhatValues,
  PriceRecordWhoValues,
  priceRecordWhatOptions,
  priceRecordWhoOptions,
  type UpdateCatalogPriceRecordFormData,
  type UpdateCatalogPriceRecordFormInput,
  updateCatalogPriceRecordSchema,
} from '@/schemas/catalogs';
import { PriceCalculationValues } from '@/schemas/pricing';
import { CategorySelector } from '@/selectors/category';
import { CompanySelector } from '@/selectors/company';
import { OfferingVariantSelector } from '@/selectors/offering-variant';
import { type PriceElementOption, PriceElementSelector } from '@/selectors/price-element';
import { PriceListSelector } from '@/selectors/price-list';
import { SiteSelector } from '@/selectors/site';

interface DialogProps {
  catalog: CatalogData;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds one value of one price element for one buyer level and one item level, over a period
export const AddPriceRecordDialog: React.FC<DialogProps> = ({ catalog, onSuccess, onCancel }) => {
  const form = useForm<CreateCatalogPriceRecordFormInput, unknown, CreateCatalogPriceRecordFormData>({
    resolver: zodResolver(createCatalogPriceRecordSchema),
    defaultValues: {
      who: PriceRecordWhoValues.EVERYONE,
      what: PriceRecordWhatValues.EVERYTHING,
      percent: null,
      validFrom: '',
    },
  });
  const createMutation = useCreateCatalogPriceRecord({ onSuccess });
  const elementPicker = useContextState<PriceElementOption>({});
  const who = useWatch({ control: form.control, name: 'who' });
  const what = useWatch({ control: form.control, name: 'what' });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  const isPercent = elementPicker.selectedOption?.additionals.calculation === PriceCalculationValues.PERCENT;

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        catalogId: catalog.id,
        data: {
          priceElementId: data.priceElementId,
          ...(data.who === PriceRecordWhoValues.CUSTOMER && data.partyId ? { partyId: data.partyId } : {}),
          ...(data.who === PriceRecordWhoValues.SITE && data.siteId ? { siteId: data.siteId } : {}),
          ...(data.who === PriceRecordWhoValues.PRICE_LIST && data.priceListId
            ? { priceListId: data.priceListId }
            : {}),
          ...(data.what === PriceRecordWhatValues.ITEM && data.offeringVariantId
            ? { offeringVariantId: data.offeringVariantId }
            : {}),
          ...(data.what === PriceRecordWhatValues.CATEGORY && data.categoryId ? { categoryId: data.categoryId } : {}),
          ...(isPercent
            ? data.percent === null
              ? {}
              : { percent: data.percent }
            : data.amount
              ? { amount: data.amount }
              : {}),
          validFrom: data.validFrom,
          ...(data.validTo ? { validTo: data.validTo } : {}),
        },
      })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <PriceElementSelector name="priceElementId" context={elementPicker} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select name="who" label="For" options={priceRecordWhoOptions} clearable={false} />
          <Select name="what" label="Applies To" options={priceRecordWhatOptions} clearable={false} />
        </div>
        {who === PriceRecordWhoValues.CUSTOMER && <CompanySelector name="partyId" label="Customer" />}
        {who === PriceRecordWhoValues.SITE && <SiteSelector name="siteId" />}
        {who === PriceRecordWhoValues.PRICE_LIST && <PriceListSelector name="priceListId" />}
        {what === PriceRecordWhatValues.ITEM && <OfferingVariantSelector name="offeringVariantId" label="Item" />}
        {what === PriceRecordWhatValues.CATEGORY && <CategorySelector name="categoryId" />}
        {isPercent ? (
          <TextField name="percent" label="Percent" placeholder="e.g. 18" type="number" positive />
        ) : (
          <CurrencyField name="amount" label="Amount Per Unit" currencyCode={catalog.currencyCode} />
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker name="validFrom" label="Valid From" />
          <DatePicker name="validTo" label="Valid To" minDate={validFrom ? parseISO(validFrom) : undefined} />
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Price Record
        </Button>
      </DialogActions>
    </Form>
  );
};

// Changes a record's value and period; what it is for is fixed
export const EditPriceRecordDialog: React.FC<DialogProps & { record: CatalogPriceRecordData }> = ({
  catalog,
  record,
  onSuccess,
  onCancel,
}) => {
  const isPercent = record.priceElementCalculation === PriceCalculationValues.PERCENT;
  const form = useForm<UpdateCatalogPriceRecordFormInput, unknown, UpdateCatalogPriceRecordFormData>({
    resolver: zodResolver(updateCatalogPriceRecordSchema),
    defaultValues: {
      ...(record.amount ? { amount: record.amount } : {}),
      percent: record.percent,
      validFrom: record.validFrom,
      ...(record.validTo ? { validTo: record.validTo } : {}),
    },
  });
  const updateMutation = useUpdateCatalogPriceRecord({ onSuccess });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: record.id,
        data: {
          ...(isPercent
            ? data.percent === null
              ? {}
              : { percent: data.percent }
            : data.amount
              ? { amount: data.amount }
              : {}),
          validFrom: data.validFrom,
          ...(data.validTo ? { validTo: data.validTo } : {}),
        },
      })}
    >
      <div className="space-y-4">
        {isPercent ? (
          <TextField name="percent" label="Percent" placeholder="e.g. 18" type="number" positive />
        ) : (
          <CurrencyField name="amount" label="Amount Per Unit" currencyCode={catalog.currencyCode} />
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker name="validFrom" label="Valid From" />
          <DatePicker name="validTo" label="Valid To" minDate={validFrom ? parseISO(validFrom) : undefined} />
        </div>
      </div>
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
