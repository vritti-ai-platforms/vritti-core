import { FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import {
  PURCHASE_CONFIRMATION_OPTIONS,
  PURCHASE_INVOICING_OPTIONS,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from '@/schemas/purchase-controls';

const OWN_SITE_TIP = 'A site of ours ships against the order, with nothing to confirm or invoice';

interface LineControlsSectionOptions {
  toOwnSite: boolean;
  ordering: PurchaseOrdering;
  invoicing: PurchaseInvoicing | undefined;
  isEstimatedPrice: boolean;
}

// What the supplier sends before a line's goods and how its invoice comes, returned as elements so they sit directly in
// the form
export function lineControlsSection({ toOwnSite, ordering, invoicing, isEstimatedPrice }: LineControlsSectionOptions) {
  const withoutOrder = ordering === PurchaseOrderingValues.RECEIPT_WITHOUT_ORDER_ALLOWED;
  const waitsForInvoice = !toOwnSite && isEstimatedPrice && invoicing === PurchaseInvoicingValues.SELF_INVOICING;
  return (
    <FormSection title="How It Is Bought" description="Starts from the supplier's buying terms.">
      <Select
        name="confirmation"
        label="Sent before the Goods"
        options={PURCHASE_CONFIRMATION_OPTIONS}
        disabled={toOwnSite || withoutOrder}
        disabledTip={toOwnSite ? OWN_SITE_TIP : 'Goods without an order have nothing to confirm or announce'}
      />
      <Select
        name="invoicing"
        label="Invoicing"
        options={PURCHASE_INVOICING_OPTIONS}
        disabled={toOwnSite}
        disabledTip={OWN_SITE_TIP}
        description={
          waitsForInvoice ? "The price is an estimate, so this line waits for the supplier's invoice" : undefined
        }
      />
    </FormSection>
  );
}
