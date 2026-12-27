import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import type { InventoryTracking } from '@/schemas/inventory-items';
import {
  PRICE_CONTROL_LABEL,
  type PriceControl,
  priceControlOptions,
  valuedPerBatchBlock,
} from '@/schemas/item-valuation';

interface ValuationSectionOptions {
  uomSymbol: string;
  currencyCode: CurrencyCode;
  tracking: InventoryTracking;
  priceControl: PriceControl | null | undefined;
  // The price control the legal entity gives an item when none is picked, once known
  defaultPriceControl: PriceControl | undefined;
}

// How a site values an item it starts to carry; a plain section rather than a component so <Form> wires each field by
// name
export function valuationSection({
  uomSymbol,
  currencyCode,
  tracking,
  priceControl,
  defaultPriceControl,
}: ValuationSectionOptions) {
  const perBatchBlock = valuedPerBatchBlock(tracking, priceControl ? priceControl : defaultPriceControl);
  return (
    <FormSection title="Valuation" contentClassName="grid grid-cols-2 gap-4">
      <Select
        name="priceControl"
        label="Price Control"
        placeholder={
          defaultPriceControl ? `${PRICE_CONTROL_LABEL[defaultPriceControl]} (company default)` : 'Company default'
        }
        options={priceControlOptions}
        clearable
      />
      <CurrencyField name="valuationPrice" label={`Price Per ${uomSymbol}`} currencyCode={currencyCode} />
      <div className="col-span-2">
        <Switch
          name="valuedPerBatch"
          label="Valued Per Batch"
          description="Stock leaves at the cost of the batch it is taken from"
          disabled={perBatchBlock !== undefined}
          disabledTip={perBatchBlock}
        />
      </div>
    </FormSection>
  );
}
