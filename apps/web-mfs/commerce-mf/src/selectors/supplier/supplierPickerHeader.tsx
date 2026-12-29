import { SelectOptionRow } from '@vritti/quantum-ui/Select';
import { SwitchFilter } from '@vritti/quantum-ui/Switch';
import { type SupplierDocumentPickerMode, SupplierPickerModeValues } from '@/schemas/suppliers';
import { UomFilter } from '@/selectors/uom';

// What the priced mode's filters need from the page
export type PricedSupplierFilterInputs = {
  // The site buys the item only from suppliers set up for it, so "Supplies this item" stays as it is
  suppliersMustSupplyItem?: boolean;
  // Lets the unit the prices are in be changed inside the picker
  onPricedUomChange?: (uomId: string) => void;
  // Offers only the units this supplier sells the item in
  pricedUomSupplierId?: string;
};

const HEADER_CLASS = 'flex flex-wrap items-center gap-2 px-3 pb-2';

const INTERNAL_FILTER = <SwitchFilter name="internalOnly" label="Internal" mode="context" />;

// The filter of a supplier picker that may list our own sites: only those
export const SUPPLIER_PICKER_HEADER = <div className={HEADER_CLASS}>{INTERNAL_FILTER}</div>;

// The filters of a document's picker: our own sites are ordered from and deliver, but are never received from without an
// order nor invoiced
export function documentPickerHeader(mode: SupplierDocumentPickerMode) {
  return mode === SupplierPickerModeValues.ORDER || mode === SupplierPickerModeValues.DELIVERY
    ? SUPPLIER_PICKER_HEADER
    : undefined;
}

// The filters of the priced mode: only the item's suppliers, only our own sites, and the unit the prices are in
export function pricedSupplierPickerHeader({
  pricedItemId,
  pricedUomId,
  suppliersMustSupplyItem,
  onPricedUomChange,
  pricedUomSupplierId,
}: PricedSupplierFilterInputs & { pricedItemId: string; pricedUomId: string | undefined }) {
  return (
    <div className={HEADER_CLASS}>
      <SwitchFilter
        name="onlySupplying"
        label="Supplies this item"
        mode="context"
        disabled={suppliersMustSupplyItem}
        disabledTip="This site buys this item only from suppliers the legal entity set it up for."
      />
      {INTERNAL_FILTER}
      {pricedUomId && onPricedUomChange && (
        <UomFilter
          name="pricedUomId"
          label="Unit"
          inventoryItemId={pricedItemId}
          supplierId={pricedUomSupplierId}
          fieldKeys={{ labelKey: 'symbol', descriptionKey: 'name' }}
          renderOption={(row) => <SelectOptionRow {...row} />}
          value={pricedUomId}
          onChange={(result) => {
            if (result) onPricedUomChange(String(result.value));
          }}
          clearable={false}
        />
      )}
    </div>
  );
}
