import { loadRemote } from '@module-federation/enhanced/runtime';
import type { SelectedOption, SelectProps, SingleSelectAnchorProps } from '@vritti/quantum-ui/Select';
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

export const OfferingSelector = remoteSelector<SelectProps & { catalogId?: string }>(
  'commerce/Selectors/Offering',
  'OfferingSelector',
);

export const OfferingVariantSelector = remoteSelector<SelectProps & { offeringId?: string; catalogId?: string }>(
  'commerce/Selectors/OfferingVariant',
  'OfferingVariantSelector',
);

export const InventoryItemSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'commerce/Selectors/InventoryItem',
  'InventoryItemSelector',
);

export const PaymentTermSelector = remoteSelector<
  DistributiveOmit<SelectProps, 'optionsEndpoint'> & { allowUnpublished?: boolean }
>('commerce/Selectors/PaymentTerm', 'PaymentTermSelector');

export const PurchaseSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'commerce/Selectors/Purchase',
  'PurchaseSelector',
);

export const SupplierSelector = remoteSelector<
  DistributiveOmit<SelectProps, 'optionsEndpoint'> & { activeOnly?: boolean }
>('commerce/Selectors/Supplier', 'SupplierSelector');

// What the commerce supplier item picker's options carry, as far as the host reads them: the unit the item is sold in
interface SupplierItemSelectFields {
  symbol: string;
}

// A supplier item picker's option as the host reads it
export type SupplierItemOption = SelectedOption<SupplierItemSelectFields, 'symbol'>;

export const SupplierItemSelector = remoteSelector<
  DistributiveOmit<
    SelectProps<SupplierItemSelectFields, 'symbol'>,
    'optionsEndpoint' | 'params' | 'fieldKeys' | 'options'
  > & {
    params?: { supplierId?: string };
  }
>('commerce/Selectors/SupplierItem', 'SupplierItemSelector');

export const SiteSupplierSelector = remoteSelector<
  DistributiveOmit<SelectProps, 'optionsEndpoint'> & {
    enrollmentStatus?: 'ENROLLED' | 'NOT_ENROLLED';
    activeOnly?: boolean;
  }
>('commerce/Selectors/SiteSupplier', 'SiteSupplierSelector');

export const SiteSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'commerce/Selectors/Site',
  'SiteSelector',
);

export const RepositorySelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'gitea/Selectors/Repository',
  'RepositorySelector',
);

export const WhatsappAccountSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'communications/Selectors/WhatsappAccount',
  'WhatsappAccountSelector',
);

export const SmsProviderSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'communications/Selectors/SmsProvider',
  'SmsProviderSelector',
);

export const TaxClassSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'>>(
  'commerce/Selectors/TaxClass',
  'TaxClassSelector',
);

export const TaxGroupSelector = remoteSelector<DistributiveOmit<SelectProps, 'optionsEndpoint'> & { anyCountry: true }>(
  'commerce/Selectors/TaxGroup',
  'TaxGroupSelector',
);
