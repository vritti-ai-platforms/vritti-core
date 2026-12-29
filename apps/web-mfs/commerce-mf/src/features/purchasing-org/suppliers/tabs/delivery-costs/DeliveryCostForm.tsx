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
import {
  deliveryCostBillerFields,
  deliveryCostRuleFields,
  deliveryCostScalesSection,
} from '@/components/delivery-costs/deliveryCostFields';
import { useAddSupplierDeliveryCost, useUpdateSupplierDeliveryCost } from '@/hooks/purchasing-org/suppliers';
import {
  type AddSupplierDeliveryCostFormData,
  addSupplierDeliveryCostSchema,
  DELIVERY_COST_CATEGORY_OPTIONS,
  DeliveryCostBillerValues,
  DeliveryCostDistributionValues,
  deliveryCostBillerFormValues,
  deliveryCostRulePayload,
  deliveryCostScaleFormValues,
  deliveryCostScalesPayload,
  otherDeliveryCostBiller,
  type SupplierDeliveryCost,
  type UpdateSupplierDeliveryCostFormData,
  updateSupplierDeliveryCostSchema,
} from '@/schemas/delivery-costs';
import { SupplierItemSelector } from '@/selectors/supplier-item';

interface AddDeliveryCostFormProps {
  supplierId: string;
  // The supplier's default order currency, which a new cost starts in
  currencyCode: CurrencyCode;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds freight, insurance or customs agreed with the supplier, for everything ordered from it or for one of its items
export const AddDeliveryCostForm: React.FC<AddDeliveryCostFormProps> = ({
  supplierId,
  currencyCode,
  onSuccess,
  onCancel,
}) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const form = useForm<AddSupplierDeliveryCostFormData>({
    resolver: zodResolver(addSupplierDeliveryCostSchema),
    defaultValues: {
      currencyCode,
      billedBy: DeliveryCostBillerValues.SUPPLIER,
      validFrom: today,
      wholeOrder: false,
      distribution: DeliveryCostDistributionValues.BY_VALUE,
      scales: [],
    },
  });
  const category = useWatch({ control: form.control, name: 'category' });
  const billedBy = useWatch({ control: form.control, name: 'billedBy' });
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
        payeeSupplierId: otherDeliveryCostBiller(data),
        validFrom: data.validFrom,
        validTo: data.validTo ? data.validTo : null,
        ...deliveryCostRulePayload(data, data.currencyCode, !!data.supplierItemId),
        scales: deliveryCostScalesPayload(data.calculation, data.scales, data.currencyCode),
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Delivery Cost" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            name="category"
            label="Cost"
            placeholder="e.g. Freight"
            options={DELIVERY_COST_CATEGORY_OPTIONS}
            onChange={() => form.resetField('payeeSupplierId')}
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
        </FormSection>
        <FormSection title="Charge" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CurrencySelector name="currencyCode" label="Currency" onChange={() => scales.replace([])} />
          {deliveryCostRuleFields({
            calculation,
            wholeOrder,
            forOneItem: !!supplierItemId,
            currencyCode: currency,
          })}
        </FormSection>
        {deliveryCostScalesSection({
          rows: scales.fields,
          onAdd: () => scales.append({ fromValue: undefined, amount: undefined }),
          onRemove: scales.remove,
          calculation,
          currencyCode: currency,
        })}
        <FormSection title="Validity and Billing" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker name="validFrom" label="Valid From" />
          <DatePicker name="validTo" label="Valid To" minDate={validFrom ? parseISO(validFrom) : undefined} />
          {deliveryCostBillerFields({ category, billedBy, supplierId, supplierLabel: 'This supplier' })}
        </FormSection>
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

// Changes how a delivery cost is charged, its breaks, who bills it and when it ends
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
      ...deliveryCostBillerFormValues(cost.payeeSupplierId, supplierId),
      ...(cost.validTo ? { validTo: cost.validTo } : {}),
      scales: deliveryCostScaleFormValues(cost.scales),
    },
  });
  const wholeOrder = useWatch({ control: form.control, name: 'wholeOrder' }) === true;
  const scales = useFieldArray({ control: form.control, name: 'scales', keyName: '_key' });
  const billedBy = useWatch({ control: form.control, name: 'billedBy' });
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
          payeeSupplierId: otherDeliveryCostBiller(data) ?? null,
          validTo: data.validTo ? data.validTo : null,
          ...deliveryCostRulePayload(data, cost.currencyCode, forOneItem),
          scales: deliveryCostScalesPayload(data.calculation, data.scales, cost.currencyCode),
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Charge" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {deliveryCostRuleFields({
            calculation: cost.calculation,
            wholeOrder,
            forOneItem,
            currencyCode: cost.currencyCode,
            calculationFixed: true,
          })}
        </FormSection>
        {deliveryCostScalesSection({
          rows: scales.fields,
          onAdd: () => scales.append({ fromValue: undefined, amount: undefined }),
          onRemove: scales.remove,
          calculation: cost.calculation,
          currencyCode: cost.currencyCode,
        })}
        <FormSection title="Validity and Billing" contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DatePicker name="validTo" label="Valid To" minDate={parseISO(cost.validFrom)} />
          {deliveryCostBillerFields({
            category: cost.category,
            billedBy,
            supplierId,
            supplierLabel: 'This supplier',
          })}
        </FormSection>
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
