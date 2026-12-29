import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddImportCost, useUpdateImportCost } from '@/hooks/legal-entity/import-consignments';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import {
  DELIVERY_COST_BILLER_LABELS,
  DELIVERY_COST_DISTRIBUTION_OPTIONS,
  DeliveryCostCategoryValues,
  DeliveryCostDistributionValues,
} from '@/schemas/delivery-costs';
import {
  IMPORT_COST_CATEGORY_OPTIONS,
  type ImportConsignment,
  type ImportCost,
  type ImportCostFormData,
  importCostPayload,
  importCostSchema,
} from '@/schemas/import-consignments';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';
import { rateOfRatio } from '@/utils/exchangeRatio';

interface ImportCostFormProps {
  consignment: Pick<ImportConsignment, 'id' | 'currencyCode' | 'expectedArrivalDate'>;
  cost?: ImportCost;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds freight, insurance or customs clearance to a consignment, or changes one no invoice names
export const ImportCostForm: React.FC<ImportCostFormProps> = ({ consignment, cost, onSuccess, onCancel }) => {
  const form = useForm<ImportCostFormData>({
    resolver: zodResolver(importCostSchema),
    defaultValues: cost
      ? {
          category: cost.category,
          payeeSupplierId: cost.payeeSupplierId,
          description: cost.description ?? '',
          amount: cost.amount,
          exchangeRate: rateOfRatio(cost.exchangeRate),
          distribution: cost.distribution,
          inCustomsValue: cost.inCustomsValue,
        }
      : { description: '', distribution: DeliveryCostDistributionValues.BY_VALUE, inCustomsValue: true },
  });
  const addMutation = useAddImportCost({ onSuccess });
  const updateMutation = useUpdateImportCost({ onSuccess });
  const [category, amount] = useWatch({ control: form.control, name: ['category', 'amount'] });
  const amountCurrency = amount?.currency;
  const isForeign = !!amountCurrency && amountCurrency !== consignment.currencyCode;

  // The rate starts from the purchasing rate on the arrival date, until another is typed
  const proposedRate = useProposedExchangeRate(
    ExchangeRateUsageValues.PURCHASING,
    { from: amountCurrency, to: consignment.currencyCode },
    consignment.expectedArrivalDate,
  );
  const isAgreedCurrency = cost?.amount.currency === amountCurrency;
  useEffect(() => {
    if (proposedRate === undefined || isAgreedCurrency || form.getFieldState('exchangeRate').isDirty) return;
    form.setValue('exchangeRate', proposedRate);
  }, [proposedRate, isAgreedCurrency, form]);

  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Cost">
          <Select
            name="category"
            label="Cost"
            placeholder="e.g. Freight"
            options={IMPORT_COST_CATEGORY_OPTIONS}
            disabled={!!cost}
            onChange={() => form.resetField('payeeSupplierId')}
          />
          <SupplierSelector
            key={category}
            name="payeeSupplierId"
            mode={SupplierPickerModeValues.BILLER}
            category={category}
            importConsignmentId={consignment.id}
            label="Billed By"
            placeholder={category ? 'Select supplier' : 'Pick the cost first'}
            description={
              category
                ? `A supplier of these goods, or one marked as ${category === DeliveryCostCategoryValues.INSURANCE ? 'an' : 'a'} ${DELIVERY_COST_BILLER_LABELS[category].toLowerCase()}`
                : undefined
            }
            disabled={!category}
          />
          <TextField name="description" label="Description" placeholder="e.g. Hamburg to Nhava Sheva" />
        </FormSection>
        <FormSection title="Amount">
          <CurrencyField name="amount" label="Amount" defaultCurrencyCode={consignment.currencyCode} />
          {isForeign && (
            <TextField
              name="exchangeRate"
              label={`1 ${amountCurrency} in ${consignment.currencyCode}`}
              type="number"
              positive
              nonZero
              placeholder="e.g. 83.25"
            />
          )}
          <Select name="distribution" label="Shared Over the Goods" options={DELIVERY_COST_DISTRIBUTION_OPTIONS} />
          {category !== DeliveryCostCategoryValues.CUSTOMS && (
            <Switch
              name="inCustomsValue"
              label="Part of the Customs Value"
              description="On for the way to the country; off for transport within it"
            />
          )}
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {cost ? 'Save Changes' : 'Add Cost'}
        </Button>
      </DialogActions>
    </>
  );

  return cost ? (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        consignmentId: consignment.id,
        costId: cost.id,
        data: importCostPayload(data, consignment.currencyCode),
      })}
    >
      {body}
    </Form>
  ) : (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        consignmentId: consignment.id,
        data: { category: data.category, ...importCostPayload(data, consignment.currencyCode) },
      })}
    >
      {body}
    </Form>
  );
};
