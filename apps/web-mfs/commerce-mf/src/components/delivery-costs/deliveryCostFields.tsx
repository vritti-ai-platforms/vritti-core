import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Plus, Trash2 } from 'lucide-react';
import {
  DELIVERY_COST_CALCULATION_OPTIONS,
  DELIVERY_COST_DISTRIBUTION_OPTIONS,
  type DeliveryCostBiller,
  DeliveryCostBillerValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  deliveryCostMeasure,
  isPerUnitDeliveryCost,
} from '@/schemas/delivery-costs';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';
import { UomSelector } from '@/selectors/uom';

interface DeliveryCostRuleFieldsOptions {
  // How the form's cost is charged so far; nothing until it is picked
  calculation: DeliveryCostCalculation | undefined;
  wholeOrder: boolean;
  // A cost for one item or one order line is charged on its line, never once for the whole order
  forOneItem: boolean;
  currencyCode: CurrencyCode;
  // How a cost is charged stays once it is saved on a supplier
  calculationFixed?: boolean;
}

// How a delivery cost is charged: the fields its way of charging needs; a plain fragment rather than a component so
// <Form> wires each field by name
export function deliveryCostRuleFields({
  calculation,
  wholeOrder,
  forOneItem,
  currencyCode,
  calculationFixed = false,
}: DeliveryCostRuleFieldsOptions) {
  const fixed = calculation === DeliveryCostCalculationValues.FIXED;
  const perQuantity = isPerUnitDeliveryCost(calculation);
  const percent = calculation === DeliveryCostCalculationValues.PERCENT;
  return (
    <>
      <Select
        name="calculation"
        label="Charged As"
        placeholder="Select how it is charged"
        options={DELIVERY_COST_CALCULATION_OPTIONS}
        disabled={calculationFixed}
        disabledTip="End this cost and add another to charge it another way"
      />
      {(fixed || perQuantity) && (
        <CurrencyField name="amount" label={perQuantity ? 'Amount per Unit' : 'Amount'} currencyCode={currencyCode} />
      )}
      {perQuantity && (
        <UomSelector
          key={calculation}
          name="uomId"
          label="Per"
          placeholder="e.g. Kilogram"
          measure={deliveryCostMeasure(calculation)}
        />
      )}
      {percent && <TextField name="percent" label="Percentage" type="number" positive placeholder="e.g. 2.5" />}
      {fixed && !forOneItem && (
        <div className="sm:col-span-2">
          <Switch
            name="wholeOrder"
            label="Once for the Whole Order"
            description="Charged one time on the order and shared over its lines, instead of on each line"
          />
        </div>
      )}
      {fixed && !forOneItem && wholeOrder && (
        <Select name="distribution" label="Shared Over the Lines" options={DELIVERY_COST_DISTRIBUTION_OPTIONS} />
      )}
    </>
  );
}

interface DeliveryCostBillerFieldsOptions {
  // What the cost is for; nothing until it is picked
  category: DeliveryCostCategory | undefined;
  billedBy: DeliveryCostBiller;
  // The supplier of the goods, and how the form calls it
  supplierId: string;
  supplierLabel: string;
}

// Who bills a delivery cost: the supplier of the goods, or a carrier (freight) or customs agent (customs); a plain
// fragment so <Form> wires each field by name
export function deliveryCostBillerFields({
  category,
  billedBy,
  supplierId,
  supplierLabel,
}: DeliveryCostBillerFieldsOptions) {
  const customs = category === DeliveryCostCategoryValues.CUSTOMS;
  return (
    <>
      <div className="sm:col-span-2">
        <RadioGroup
          name="billedBy"
          label="Who bills this cost?"
          options={[
            { value: DeliveryCostBillerValues.SUPPLIER, label: supplierLabel },
            { value: DeliveryCostBillerValues.OTHER, label: 'Another company' },
          ]}
        />
      </div>
      {billedBy === DeliveryCostBillerValues.OTHER && (
        <SupplierSelector
          key={category}
          name="payeeSupplierId"
          mode={SupplierPickerModeValues.BILLER}
          category={category}
          excludeId={supplierId}
          label={customs ? 'Customs Agent' : 'Carrier'}
          placeholder={category ? `Select ${customs ? 'customs agent' : 'carrier'}` : 'Pick freight or customs first'}
          required
          disabled={!category}
        />
      )}
    </>
  );
}

interface DeliveryCostScalesSectionOptions {
  // The form's breaks, each with the key its row keeps
  rows: { _key: string }[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  calculation: DeliveryCostCalculation | undefined;
  currencyCode: CurrencyCode;
}

// A delivery cost's breaks: from each quantity (a cost charged per quantity) or goods value (any other) up, the cost
// charges the amount or percentage beside it instead; a plain section so <Form> wires each field by name
export function deliveryCostScalesSection({
  rows,
  onAdd,
  onRemove,
  calculation,
  currencyCode,
}: DeliveryCostScalesSectionOptions) {
  const perQuantity = isPerUnitDeliveryCost(calculation);
  const percent = calculation === DeliveryCostCalculationValues.PERCENT;
  return (
    <FormSection title="Breaks" contentClassName="flex flex-col gap-2">
      {rows.map((field, index) => (
        <div key={field._key} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {perQuantity ? (
              <TextField
                name={`scales.${index}.fromQuantity`}
                label="From Quantity"
                type="number"
                decimals={3}
                positive
                placeholder="e.g. 500"
              />
            ) : (
              <CurrencyField name={`scales.${index}.fromValue`} label="From Goods Value" currencyCode={currencyCode} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {percent ? (
              <TextField
                name={`scales.${index}.percent`}
                label="Percentage"
                type="number"
                positive
                placeholder="e.g. 1.5"
              />
            ) : (
              <CurrencyField
                name={`scales.${index}.amount`}
                label={perQuantity ? 'Amount per Unit' : 'Amount'}
                currencyCode={currencyCode}
              />
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-6 shrink-0 text-muted-foreground"
            aria-label="Remove break"
            onClick={() => onRemove(index)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        startAdornment={<Plus className="size-4" />}
        disabled={calculation === undefined}
        disabledTip="Pick how it is charged first"
        onClick={onAdd}
      >
        Add Break
      </Button>
    </FormSection>
  );
}
