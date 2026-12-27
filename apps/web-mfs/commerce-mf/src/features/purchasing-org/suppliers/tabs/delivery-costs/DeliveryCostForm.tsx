import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { deliveryCostRuleFields, deliveryCostScalesSection } from '@/components/delivery-costs/deliveryCostFields';
import { useAddSupplierDeliveryCost, useUpdateSupplierDeliveryCost } from '@/hooks/purchasing-org/suppliers';
import {
  type AddSupplierDeliveryCostFormData,
  addSupplierDeliveryCostSchema,
  DELIVERY_COST_CATEGORY_OPTIONS,
  DeliveryCostDistributionValues,
  deliveryCostRulePayload,
  deliveryCostScaleFormValues,
  deliveryCostScalesPayload,
  type SupplierDeliveryCost,
  type UpdateSupplierDeliveryCostFormData,
  updateSupplierDeliveryCostSchema,
} from '@/schemas/delivery-costs';
import { SupplierSelector } from '@/selectors/supplier';
import { SupplierItemSelector } from '@/selectors/supplier-item';

interface AddDeliveryCostFormProps {
  supplierId: string;
  // The supplier's default order currency and every currency it is ordered in
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds freight or customs agreed with the supplier, for everything ordered from it or for one of its items
export const AddDeliveryCostForm: React.FC<AddDeliveryCostFormProps> = ({
  supplierId,
  currencyCode,
  currencyCodes,
  onSuccess,
  onCancel,
}) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const form = useForm<AddSupplierDeliveryCostFormData>({
    resolver: zodResolver(addSupplierDeliveryCostSchema),
    defaultValues: {
      currencyCode,
      validFrom: today,
      wholeOrder: false,
      distribution: DeliveryCostDistributionValues.BY_VALUE,
      scales: [],
    },
  });
  const calculation = useWatch({ control: form.control, name: 'calculation' });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const supplierItemId = useWatch({ control: form.control, name: 'supplierItemId' });
  const currency = useWatch({ control: form.control, name: 'currencyCode' });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  const scales = useFieldArray({ control: form.control, name: 'scales', keyName: '_key' });
  const addMutation = useAddSupplierDeliveryCost(supplierId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        category: data.category,
        supplierItemId: data.supplierItemId,
        currencyCode: data.currencyCode,
        payeeSupplierId: data.payeeSupplierId,
        validFrom: data.validFrom,
        validTo: data.validTo ? data.validTo : null,
        ...deliveryCostRulePayload(data, data.currencyCode, !!data.supplierItemId),
        scales: deliveryCostScalesPayload(data.calculation, data.scales, data.currencyCode),
      })}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormSection title="Delivery Cost" contentClassName="flex flex-col gap-4">
          <Select
            name="category"
            label="Cost"
            placeholder="Freight or customs"
            options={DELIVERY_COST_CATEGORY_OPTIONS}
          />
          <SupplierItemSelector
            name="supplierItemId"
            label="Item"
            placeholder="Everything ordered from the supplier"
            mode="plain"
            supplierId={supplierId}
            clearable
            onChange={() => form.setValue('wholeOrder', false)}
          />
          <CurrencySelector
            name="currencyCode"
            label="Order Currency"
            includeCodes={currencyCodes}
            disabled={currencyCodes.length < 2}
            disabledTip={`You order from this supplier only in ${currencyCode}`}
            onChange={() => scales.replace([])}
          />
          {deliveryCostRuleFields({
            calculation,
            wholeOrder,
            forOneItem: !!supplierItemId,
            currencyCode: currency,
          })}
        </FormSection>

        <div className="flex flex-col gap-6">
          <FormSection title="Validity">
            <DatePicker name="validFrom" label="Valid From" />
            <DatePicker name="validTo" label="Valid To" minDate={validFrom ? parseISO(validFrom) : undefined} />
          </FormSection>
          <FormSection title="Paid To" contentClassName="block">
            <SupplierSelector name="payeeSupplierId" label="Supplier Paid" placeholder="This supplier" clearable />
          </FormSection>
          {deliveryCostScalesSection({
            rows: scales.fields,
            onAdd: () => scales.append({ fromValue: undefined, amount: undefined }),
            onRemove: scales.remove,
            calculation,
            currencyCode: currency,
          })}
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Delivery Cost
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditDeliveryCostFormProps {
  supplierId: string;
  cost: SupplierDeliveryCost;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how a delivery cost is charged, its breaks, who is paid and when it ends
export const EditDeliveryCostForm: React.FC<EditDeliveryCostFormProps> = ({
  supplierId,
  cost,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateSupplierDeliveryCostFormData>({
    resolver: zodResolver(updateSupplierDeliveryCostSchema),
    defaultValues: {
      calculation: cost.calculation,
      wholeOrder: cost.wholeOrder,
      distribution: cost.distribution === null ? DeliveryCostDistributionValues.BY_VALUE : cost.distribution,
      ...(cost.amount ? { amount: cost.amount } : {}),
      ...(cost.percent === null ? {} : { percent: cost.percent }),
      ...(cost.uomId ? { uomId: cost.uomId } : {}),
      ...(cost.payeeSupplierId ? { payeeSupplierId: cost.payeeSupplierId } : {}),
      ...(cost.validTo ? { validTo: cost.validTo } : {}),
      scales: deliveryCostScaleFormValues(cost.scales),
    },
  });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const scales = useFieldArray({ control: form.control, name: 'scales', keyName: '_key' });
  const updateMutation = useUpdateSupplierDeliveryCost(supplierId, { onSuccess });
  const forOneItem = cost.supplierItemId !== null;

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        costId: cost.id,
        data: {
          payeeSupplierId: data.payeeSupplierId ? data.payeeSupplierId : null,
          validTo: data.validTo ? data.validTo : null,
          ...deliveryCostRulePayload(data, cost.currencyCode, forOneItem),
          scales: deliveryCostScalesPayload(data.calculation, data.scales, cost.currencyCode),
        },
      })}
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <FormSection title="Delivery Cost" contentClassName="flex flex-col gap-4">
          {deliveryCostRuleFields({
            calculation: cost.calculation,
            wholeOrder,
            forOneItem,
            currencyCode: cost.currencyCode,
            calculationFixed: true,
          })}
        </FormSection>

        <div className="flex flex-col gap-6">
          <FormSection title="Validity" contentClassName="block">
            <DatePicker name="validTo" label="Valid To" minDate={parseISO(cost.validFrom)} />
          </FormSection>
          <FormSection title="Paid To" contentClassName="block">
            <SupplierSelector name="payeeSupplierId" label="Supplier Paid" placeholder="This supplier" clearable />
          </FormSection>
          {deliveryCostScalesSection({
            rows: scales.fields,
            onAdd: () => scales.append({ fromValue: undefined, amount: undefined }),
            onRemove: scales.remove,
            calculation: cost.calculation,
            currencyCode: cost.currencyCode,
          })}
        </div>
      </div>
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
