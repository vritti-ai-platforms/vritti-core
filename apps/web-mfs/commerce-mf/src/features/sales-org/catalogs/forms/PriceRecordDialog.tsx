import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useCreateCatalogPriceRecord, useUpdateCatalogPriceRecord } from '@/hooks/sales-org/catalogs';
import {
  type CatalogData,
  type CatalogPriceRecordData,
  type CatalogPriceRecordScalePayload,
  type CreateCatalogPriceRecordFormData,
  type CreateCatalogPriceRecordFormInput,
  createCatalogPriceRecordSchema,
  MAX_PRICE_RECORD_SCALES,
  type UpdateCatalogPriceRecordFormData,
  type UpdateCatalogPriceRecordFormInput,
  updateCatalogPriceRecordSchema,
} from '@/schemas/catalogs';
import {
  isPercentCalculation,
  NO_KEY_FIELDS_LABEL,
  PRICE_SCALE_TYPE_LABEL,
  type PriceCalculation,
  PriceCalculationValues,
  type PriceKeyField,
  PriceKeyFieldValues,
  type PriceScaleBasis,
  PriceScaleBasisValues,
  type PriceScaleType,
  PriceScaleTypeValues,
  priceKeyFieldOptions,
  priceScaleTypeOptions,
} from '@/schemas/pricing';
import { CategorySelector } from '@/selectors/category';
import { CompanySelector } from '@/selectors/company';
import { OfferingVariantSelector } from '@/selectors/offering-variant';
import { type PriceElementOption, PriceElementSelector } from '@/selectors/price-element';
import { PriceListSelector } from '@/selectors/price-list';
import { SiteSelector } from '@/selectors/site';
import { TaxClassSelector } from '@/selectors/tax-class';
import { UomSelector } from '@/selectors/uom';

type RecordValueForm = Pick<
  UpdateCatalogPriceRecordFormData,
  'amount' | 'percent' | 'perQuantity' | 'uomId' | 'scaleUomId' | 'scaleType' | 'scales'
>;

// What a record form sends for its value, by how its element is calculated: a percent; an amount for a quantity of a
// unit; or a fixed amount. With it go its scales, when the element is scaled: the unit they are counted in for scales
// by quantity, and how they are read when the element leaves that open
function valuePayload(
  data: RecordValueForm,
  calculation: PriceCalculation | undefined,
  scaleBasis: PriceScaleBasis | undefined,
  elementScaleType: PriceScaleType | null,
) {
  const isPercent = isPercentCalculation(calculation);
  const byValue = scaleBasis === PriceScaleBasisValues.VALUE;
  const isScaled = byValue || scaleBasis === PriceScaleBasisValues.QUANTITY;
  const scales = isScaled ? scalePayload(data.scales, isPercent, byValue) : [];
  const ownValue = () => {
    if (isPercent) return data.percent === null ? {} : { percent: data.percent };
    if (!data.amount) return {};
    if (calculation === PriceCalculationValues.FIXED_AMOUNT) return { amount: data.amount };
    return data.uomId && data.perQuantity !== null
      ? { amount: data.amount, uomId: data.uomId, perQuantity: data.perQuantity }
      : { amount: data.amount };
  };
  return {
    ...ownValue(),
    ...(scales.length > 0 && !byValue && data.scaleUomId ? { scaleUomId: data.scaleUomId } : {}),
    ...(scales.length > 0 && elementScaleType === null && data.scaleType ? { scaleType: data.scaleType } : {}),
    scales,
  };
}

// The key a record form sends: the value of each field the record is keyed by, and nothing for the others
function keyPayload(data: CreateCatalogPriceRecordFormData) {
  const keyed = (field: PriceKeyField) => data.keyFields.includes(field);
  return {
    ...(keyed(PriceKeyFieldValues.CUSTOMER) && data.partyId ? { partyId: data.partyId } : {}),
    ...(keyed(PriceKeyFieldValues.SITE) && data.siteId ? { siteId: data.siteId } : {}),
    ...(keyed(PriceKeyFieldValues.PRICE_LIST) && data.priceListId ? { priceListId: data.priceListId } : {}),
    ...(keyed(PriceKeyFieldValues.ITEM) && data.offeringVariantId ? { offeringVariantId: data.offeringVariantId } : {}),
    ...(keyed(PriceKeyFieldValues.CATEGORY) && data.categoryId ? { categoryId: data.categoryId } : {}),
    ...(keyed(PriceKeyFieldValues.ITEM_TAX_CLASS) && data.taxClassId ? { taxClassId: data.taxClassId } : {}),
    ...(keyed(PriceKeyFieldValues.DEPARTURE_COUNTRY) && data.departureCountryCode
      ? { departureCountryCode: data.departureCountryCode }
      : {}),
    ...(keyed(PriceKeyFieldValues.DEPARTURE_REGION) && data.departureRegion
      ? { departureRegion: data.departureRegion }
      : {}),
    ...(keyed(PriceKeyFieldValues.DESTINATION_COUNTRY) && data.destinationCountryCode
      ? { destinationCountryCode: data.destinationCountryCode }
      : {}),
    ...(keyed(PriceKeyFieldValues.DESTINATION_REGION) && data.destinationRegion
      ? { destinationRegion: data.destinationRegion }
      : {}),
  };
}

// The heading over the level boxes of the scale rows, by how the scales are read
function scaleLevelHint(scaleType: PriceScaleType | undefined, byValue: boolean) {
  const what = byValue ? 'Value' : 'Quantity';
  return scaleType === undefined || scaleType === PriceScaleTypeValues.FROM ? `From ${what}` : `Up To ${what}`;
}

// The scales a record form sends, each at its quantity or its value, with the amount or the percent its element takes
function scalePayload(
  scales: UpdateCatalogPriceRecordFormData['scales'],
  isPercent: boolean,
  byValue: boolean,
): CatalogPriceRecordScalePayload[] {
  return scales.flatMap<CatalogPriceRecordScalePayload>((scale) => {
    const level = byValue
      ? scale.scaleValue
        ? { scaleValue: scale.scaleValue }
        : undefined
      : scale.scaleQuantity === null
        ? undefined
        : { scaleQuantity: scale.scaleQuantity };
    if (!level) return [];
    if (isPercent) return scale.percent === null ? [] : [{ ...level, percent: scale.percent }];
    return scale.amount ? [{ ...level, amount: scale.amount }] : [];
  });
}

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
      keyFields: [],
      departureRegion: '',
      destinationRegion: '',
      percent: null,
      perQuantity: 1,
      scales: [],
      validFrom: '',
    },
  });
  const createMutation = useCreateCatalogPriceRecord({ onSuccess });
  const elementPicker = useContextState<PriceElementOption>({});
  const keyFields = useWatch({ control: form.control, name: 'keyFields' });
  const keyed = (field: PriceKeyField) => keyFields.includes(field);
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  const scales = useFieldArray({ control: form.control, name: 'scales' });
  const calculation = elementPicker.selectedOption?.additionals.calculation;
  const scaleBasis = elementPicker.selectedOption?.additionals.scaleBasis;
  const isPercent = isPercentCalculation(calculation);
  const isFixed = calculation === PriceCalculationValues.FIXED_AMOUNT;
  const byValue = scaleBasis === PriceScaleBasisValues.VALUE;
  const isScaled = byValue || scaleBasis === PriceScaleBasisValues.QUANTITY;
  const pickedScaleType = elementPicker.selectedOption?.additionals.scaleType;
  const elementScaleType = pickedScaleType === undefined ? null : pickedScaleType;
  const ownScaleType = useWatch({ control: form.control, name: 'scaleType' });
  const scaleType = elementScaleType === null ? ownScaleType : elementScaleType;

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
          ...keyPayload(data),
          ...valuePayload(data, calculation, scaleBasis, elementScaleType),
          validFrom: data.validFrom,
          ...(data.validTo ? { validTo: data.validTo } : {}),
        },
      })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <PriceElementSelector name="priceElementId" context={elementPicker} />
        <Select
          name="keyFields"
          label="Keyed By"
          placeholder={NO_KEY_FIELDS_LABEL}
          options={priceKeyFieldOptions}
          multiple
        />
        {keyed(PriceKeyFieldValues.CUSTOMER) && <CompanySelector name="partyId" label="Customer" />}
        {keyed(PriceKeyFieldValues.SITE) && <SiteSelector name="siteId" />}
        {keyed(PriceKeyFieldValues.PRICE_LIST) && <PriceListSelector name="priceListId" />}
        {keyed(PriceKeyFieldValues.ITEM) && <OfferingVariantSelector name="offeringVariantId" label="Item" />}
        {keyed(PriceKeyFieldValues.CATEGORY) && <CategorySelector name="categoryId" />}
        {keyed(PriceKeyFieldValues.ITEM_TAX_CLASS) && <TaxClassSelector name="taxClassId" label="Item Tax Class" />}
        {keyed(PriceKeyFieldValues.DEPARTURE_COUNTRY) && (
          <ISOCountrySelector name="departureCountryCode" label="Departure Country" />
        )}
        {keyed(PriceKeyFieldValues.DEPARTURE_REGION) && (
          <TextField name="departureRegion" label="Departure Region" placeholder="e.g. Telangana" />
        )}
        {keyed(PriceKeyFieldValues.DESTINATION_COUNTRY) && (
          <ISOCountrySelector name="destinationCountryCode" label="Destination Country" />
        )}
        {keyed(PriceKeyFieldValues.DESTINATION_REGION) && (
          <TextField name="destinationRegion" label="Destination Region" placeholder="e.g. Karnataka" />
        )}
        {isPercent ? (
          <TextField name="percent" label="Percent" placeholder="e.g. 18" type="number" positive />
        ) : isFixed ? (
          <CurrencyField name="amount" label="Fixed Amount" currencyCode={catalog.currencyCode} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CurrencyField name="amount" label="Amount" currencyCode={catalog.currencyCode} />
            <TextField name="perQuantity" label="Per" placeholder="e.g. 1" type="number" positive />
            <UomSelector name="uomId" label="Unit" />
          </div>
        )}
        {isScaled && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Typography variant="body2" className="font-medium">
                {byValue ? 'Value Scales' : 'Quantity Scales'}
              </Typography>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  scales.append({ scaleQuantity: null, scaleValue: undefined, amount: undefined, percent: null })
                }
                disabled={scales.fields.length >= MAX_PRICE_RECORD_SCALES}
                disabledTip={`A record holds at most ${MAX_PRICE_RECORD_SCALES} scales`}
              >
                <Plus className="mr-1 size-3" />
                Add Scale
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                name="scaleType"
                label="Scale Type"
                placeholder={elementScaleType === null ? 'Select scale type' : PRICE_SCALE_TYPE_LABEL[elementScaleType]}
                options={priceScaleTypeOptions}
                disabled={elementScaleType !== null}
                disabledTip="The price element already says how its scales are read"
              />
              {!byValue && <UomSelector name="scaleUomId" label="Scale Unit" />}
            </div>
            {scales.fields.length > 0 && (
              <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
                <div className="w-60 shrink-0">{scaleLevelHint(scaleType, byValue)}</div>
                <div className="min-w-0 flex-1">{isPercent ? 'Percent' : 'Amount'}</div>
                <div className="w-8" />
              </div>
            )}
            {scales.fields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
                <div className="w-60 shrink-0">
                  {byValue ? (
                    <CurrencyField name={`scales.${index}.scaleValue`} currencyCode={catalog.currencyCode} />
                  ) : (
                    <TextField name={`scales.${index}.scaleQuantity`} placeholder="e.g. 10" type="number" positive />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {isPercent ? (
                    <TextField name={`scales.${index}.percent`} placeholder="e.g. 20" type="number" positive />
                  ) : (
                    <CurrencyField name={`scales.${index}.amount`} currencyCode={catalog.currencyCode} />
                  )}
                </div>
                <div className="flex h-9 items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                    onClick={() => scales.remove(index)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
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

// Changes a record's value, scales and period; what it is for is fixed
export const EditPriceRecordDialog: React.FC<DialogProps & { record: CatalogPriceRecordData }> = ({
  catalog,
  record,
  onSuccess,
  onCancel,
}) => {
  const calculation = record.priceElementCalculation;
  const scaleBasis = record.priceElementScaleBasis;
  const isPercent = isPercentCalculation(calculation);
  const isFixed = calculation === PriceCalculationValues.FIXED_AMOUNT;
  const byValue = scaleBasis === PriceScaleBasisValues.VALUE;
  const isScaled = byValue || scaleBasis === PriceScaleBasisValues.QUANTITY;
  const elementScaleType = record.priceElementScaleType;
  const form = useForm<UpdateCatalogPriceRecordFormInput, unknown, UpdateCatalogPriceRecordFormData>({
    resolver: zodResolver(updateCatalogPriceRecordSchema),
    defaultValues: {
      ...(record.amount ? { amount: record.amount } : {}),
      percent: record.percent,
      perQuantity: record.perQuantity,
      ...(record.uomId ? { uomId: record.uomId } : {}),
      ...(record.scaleUomId ? { scaleUomId: record.scaleUomId } : {}),
      ...(record.scaleType ? { scaleType: record.scaleType } : {}),
      scales: record.scales.map((scale) => ({
        scaleQuantity: scale.scaleQuantity,
        scaleValue: scale.scaleValue === null ? undefined : scale.scaleValue,
        amount: scale.amount === null ? undefined : scale.amount,
        percent: scale.percent,
      })),
      validFrom: record.validFrom,
      ...(record.validTo ? { validTo: record.validTo } : {}),
    },
  });
  const updateMutation = useUpdateCatalogPriceRecord({ onSuccess });
  const scales = useFieldArray({ control: form.control, name: 'scales' });
  const ownScaleType = useWatch({ control: form.control, name: 'scaleType' });
  const scaleType = elementScaleType === null ? ownScaleType : elementScaleType;
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: record.id,
        data: {
          ...valuePayload(data, calculation, scaleBasis, elementScaleType),
          validFrom: data.validFrom,
          ...(data.validTo ? { validTo: data.validTo } : {}),
        },
      })}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {isPercent ? (
          <TextField name="percent" label="Percent" placeholder="e.g. 18" type="number" positive />
        ) : isFixed ? (
          <CurrencyField name="amount" label="Fixed Amount" currencyCode={catalog.currencyCode} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CurrencyField name="amount" label="Amount" currencyCode={catalog.currencyCode} />
            <TextField name="perQuantity" label="Per" placeholder="e.g. 1" type="number" positive />
            <UomSelector name="uomId" label="Unit" />
          </div>
        )}
        {isScaled && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Typography variant="body2" className="font-medium">
                {byValue ? 'Value Scales' : 'Quantity Scales'}
              </Typography>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  scales.append({ scaleQuantity: null, scaleValue: undefined, amount: undefined, percent: null })
                }
                disabled={scales.fields.length >= MAX_PRICE_RECORD_SCALES}
                disabledTip={`A record holds at most ${MAX_PRICE_RECORD_SCALES} scales`}
              >
                <Plus className="mr-1 size-3" />
                Add Scale
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                name="scaleType"
                label="Scale Type"
                placeholder={elementScaleType === null ? 'Select scale type' : PRICE_SCALE_TYPE_LABEL[elementScaleType]}
                options={priceScaleTypeOptions}
                disabled={elementScaleType !== null}
                disabledTip="The price element already says how its scales are read"
              />
              {!byValue && <UomSelector name="scaleUomId" label="Scale Unit" />}
            </div>
            {scales.fields.length > 0 && (
              <div className="flex items-center gap-1.5 border border-transparent px-2 text-xs font-medium text-muted-foreground">
                <div className="w-60 shrink-0">{scaleLevelHint(scaleType, byValue)}</div>
                <div className="min-w-0 flex-1">{isPercent ? 'Percent' : 'Amount'}</div>
                <div className="w-8" />
              </div>
            )}
            {scales.fields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-1.5 rounded-lg border p-2">
                <div className="w-60 shrink-0">
                  {byValue ? (
                    <CurrencyField name={`scales.${index}.scaleValue`} currencyCode={catalog.currencyCode} />
                  ) : (
                    <TextField name={`scales.${index}.scaleQuantity`} placeholder="e.g. 10" type="number" positive />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {isPercent ? (
                    <TextField name={`scales.${index}.percent`} placeholder="e.g. 20" type="number" positive />
                  ) : (
                    <CurrencyField name={`scales.${index}.amount`} currencyCode={catalog.currencyCode} />
                  )}
                </div>
                <div className="flex h-9 items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink"
                    onClick={() => scales.remove(index)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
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
