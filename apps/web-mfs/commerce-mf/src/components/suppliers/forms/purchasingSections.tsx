import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup, type RadioOption } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type React from 'react';
import { LocationRoleValues } from '@/schemas/locations';
import { PurchaseFlowStepValues, type PurchaseTypeOption } from '@/schemas/purchases';
import { LocationSelector } from '@/selectors/location';
import { UserSelector } from '@/selectors/user';

const STORAGE_ROLES = `${LocationRoleValues.STORAGE},${LocationRoleValues.RESERVED_STORAGE}`;

interface PurchasingSectionsOptions {
  typeOptions: RadioOption[];
  // The purchase type picked, to set apart the settings its flow never reaches
  type: PurchaseTypeOption | undefined;
  // The enrollment's site, whose locations goods land in; unknown until it is picked
  siteId: string | undefined;
  approvalEnabled: boolean;
  qualityCheckEnabled: boolean;
  leCurrencyCode: CurrencyCode;
}

// The purchasing form sections an enrollment is set up with, laid out in the order its documents run: the purchase
// type, approval on the purchase order, whether receipts wait in quarantine, the invoice tolerances. Returned as a fragment, not a
// component, so the Form wires every field inside it.
export function purchasingSections({
  typeOptions,
  type,
  siteId,
  approvalEnabled,
  qualityCheckEnabled,
  leCurrencyCode,
}: PurchasingSectionsOptions): React.ReactElement {
  const approvalUnused = type && !type.steps.includes(PurchaseFlowStepValues.PURCHASE_ORDER);
  const tolerancesUnused = type && !type.steps.includes(PurchaseFlowStepValues.SUPPLIER_INVOICE);
  const locationParams: Record<string, string> = siteId
    ? { locationRoles: STORAGE_ROLES, atSiteId: siteId }
    : { locationRoles: STORAGE_ROLES };

  return (
    <>
      <FormSection
        title="Purchase Type"
        description="The documents purchases from this supplier go through at the site"
        contentClassName="block"
      >
        <RadioGroup name="purchaseType" variant="card" orientation="horizontal" options={typeOptions} />
      </FormSection>

      <FormSection
        title="Approval"
        description={
          approvalUnused
            ? `Not used by ${type.label}: no purchase order is sent before the goods arrive`
            : 'Who approves a purchase order before it is sent'
        }
        className={cn(approvalUnused && 'opacity-60')}
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <Switch
            name="approvalEnabled"
            label="Approval"
            description="Purchase orders to this supplier wait for approval before they are sent"
          />
        </div>
        {approvalEnabled && (
          <>
            <UserSelector name="approverUserIds" label="Approvers" multiple description="Any one of them can approve" />
            <CurrencyField
              name="approvalThreshold"
              label="Only Above (optional)"
              currencyCode={leCurrencyCode}
              description="Leave empty to approve every purchase order"
            />
          </>
        )}
      </FormSection>

      <FormSection
        title="Receipt"
        description="Whether received goods wait in quarantine until released"
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <Switch
            name="qualityCheckEnabled"
            label="Quality check"
            description="Receipts land in quarantine until released"
          />
        </div>
        {qualityCheckEnabled && (
          <LocationSelector
            name="quarantineLocationId"
            label="Quarantine Location"
            placeholder={siteId ? 'Select location' : 'Select a site first'}
            params={locationParams}
            disabled={!siteId}
          />
        )}
      </FormSection>

      <FormSection
        title="Invoice Tolerances"
        description={
          tolerancesUnused
            ? `Not used by ${type.label}: no supplier invoice is matched against the order and the receipt`
            : "Differences within these limits don't put an invoice on hold"
        }
        className={cn(tolerancesUnused && 'opacity-60')}
        contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <TextField name="priceTolerancePct" label="Price (%)" type="number" min={0} />
        <TextField name="qtyTolerancePct" label="Quantity (%)" type="number" min={0} />
        <CurrencyField name="amountTolerance" label="Amount" currencyCode={leCurrencyCode} />
      </FormSection>
    </>
  );
}
