import { loadRemote } from '@module-federation/enhanced/runtime';
import type { NoSelectFields, SelectedOption, SelectProps, SingleSelectAnchorProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { type ComponentType, lazy, type ReactElement, Suspense } from 'react';

const IDLE_ANCHOR: SingleSelectAnchorProps<never> = { selectedOption: undefined, open: false, disabled: true };

// What every remote selector takes, whatever its options carry: an anchor to stand in while it loads
interface RemoteSelectorProps {
  anchor?: (props: SingleSelectAnchorProps<never>) => ReactElement;
}

// What a remote selector shows while it loads, or when its MF cannot be reached: the caller's own anchor, unselected
function AnchorOnly({ anchor }: RemoteSelectorProps) {
  return anchor ? anchor(IDLE_ANCHOR) : null;
}

type RemoteSelectProps<TFields extends object = NoSelectFields, TKeys extends string = never> = DistributiveOmit<
  SelectProps<TFields, TKeys>,
  'optionsEndpoint' | 'options' | 'params' | 'fieldKeys'
>;

// A selector owned by an MF, loaded from the module it exposes so the host never keeps its own copy
function remoteSelector<P extends RemoteSelectorProps>(moduleId: string, exportName: string): ComponentType<P> {
  const Remote = lazy(async (): Promise<{ default: ComponentType<P> }> => {
    try {
      const exposed = await loadRemote<Record<string, ComponentType<P>>>(moduleId);
      const component = exposed?.[exportName];
      if (component) return { default: component };
      console.error(`[RemoteSelectors] ${moduleId} does not export ${exportName}`);
    } catch (error) {
      console.error(`[RemoteSelectors] Failed to load ${moduleId}:`, error);
    }
    return { default: AnchorOnly };
  });

  return (props: P) => (
    <Suspense fallback={<AnchorOnly {...props} />}>
      <Remote {...props} />
    </Suspense>
  );
}

export const OfferingSelector = remoteSelector<RemoteSelectProps & { catalogId?: string }>(
  'commerce/Selectors/Offering',
  'OfferingSelector',
);

export const OfferingVariantSelector = remoteSelector<RemoteSelectProps & { offeringId?: string; catalogId?: string }>(
  'commerce/Selectors/OfferingVariant',
  'OfferingVariantSelector',
);

export const InventoryItemSelector = remoteSelector<
  RemoteSelectProps &
    (
      | { mode?: 'plain'; newForSupplierId?: string; notAtSiteId?: string }
      | { mode: 'atSite'; siteId: string; notOnPurchaseId?: string }
      | { mode: 'forSupplier'; siteId: string; supplierId: string }
    )
>('commerce/Selectors/InventoryItem', 'InventoryItemSelector');

export const PaymentTermSelector = remoteSelector<RemoteSelectProps & { allowUnpublished?: boolean }>(
  'commerce/Selectors/PaymentTerm',
  'PaymentTermSelector',
);

export const PurchaseSelector = remoteSelector<RemoteSelectProps>('commerce/Selectors/Purchase', 'PurchaseSelector');

type PricedSupplierInputs = {
  mode: 'priced';
  pricedItemId: string;
  pricedUomId?: string;
  pricedUomSymbol?: string;
};

export const SupplierSelector = remoteSelector<
  RemoteSelectProps & { activeOnly?: boolean; forPurchaseId?: string } & (
      | { mode?: 'plain'; siteId?: string }
      | (PricedSupplierInputs & { siteId: string })
    )
>('commerce/Selectors/Supplier', 'SupplierSelector');

// What the commerce supplier item picker's options carry, as far as the host reads them: the unit the item is sold in
interface SupplierItemSelectFields {
  symbol: string;
}

// A supplier item picker's option as the host reads it
export type SupplierItemOption = SelectedOption<SupplierItemSelectFields, 'symbol'>;

export const SupplierItemSelector = remoteSelector<
  RemoteSelectProps<SupplierItemSelectFields, 'symbol'> & {
    supplierId?: string;
    purchaseOrderId?: string;
    excludeOnGoodsReceiptId?: string;
  }
>('commerce/Selectors/SupplierItem', 'SupplierItemSelector');

export const SiteSupplierSelector = remoteSelector<
  RemoteSelectProps & {
    enrollmentStatus?: 'ENROLLED' | 'NOT_ENROLLED';
    activeOnly?: boolean;
    forPurchaseId?: string;
    siteId?: string;
  } & ({ mode?: 'plain' } | PricedSupplierInputs)
>('commerce/Selectors/SiteSupplier', 'SiteSupplierSelector');

export const SiteSelector = remoteSelector<RemoteSelectProps & { notCarryingItemId?: string }>(
  'commerce/Selectors/Site',
  'SiteSelector',
);

export const RepositorySelector = remoteSelector<RemoteSelectProps>('gitea/Selectors/Repository', 'RepositorySelector');

export const WhatsappAccountSelector = remoteSelector<RemoteSelectProps>(
  'communications/Selectors/WhatsappAccount',
  'WhatsappAccountSelector',
);

export const SmsProviderSelector = remoteSelector<RemoteSelectProps>(
  'communications/Selectors/SmsProvider',
  'SmsProviderSelector',
);

export const TaxClassSelector = remoteSelector<RemoteSelectProps>('commerce/Selectors/TaxClass', 'TaxClassSelector');

export const TaxGroupSelector = remoteSelector<
  RemoteSelectProps & ({ country: string | undefined; anyCountry?: never } | { anyCountry: true; country?: never })
>('commerce/Selectors/TaxGroup', 'TaxGroupSelector');
