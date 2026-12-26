import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import type React from 'react';
import { FULFILMENT_TYPE_META } from '@/schemas/offerings';
import type { OfferingsBinding } from '../../bindings';
import { VariantHeaderActions } from '../../components/VariantHeaderActions';
import { BomTab } from './tabs/BomTab';
import { OverviewTab } from './tabs/OverviewTab';
import { PropertiesTab } from './tabs/PropertiesTab';

interface VariantDetailProps {
  binding: OfferingsBinding;
}

export const VariantDetail: React.FC<VariantDetailProps> = ({ binding }) => {
  const { permissions: PERMISSIONS } = binding;
  const { slug, variantSlug } = useSlugParams('slug', 'variantSlug');
  const { data: offering } = binding.useOffering(slug.id);
  const { data: variant } = binding.useOfferingVariant(variantSlug.id);
  const { data: counts, isLoading: countsLoading } = binding.useOfferingVariantCounts(variantSlug.id);
  const setStatusMutation = binding.useUpdateOfferingVariant();
  const meta = FULFILMENT_TYPE_META[variant.fulfilmentType];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title={variant.code}
        description={variant.name}
        titleSlot={
          <StatusSwitch
            size="md"
            checked={variant.isActive}
            permission={PERMISSIONS.variants.edit}
            disabled={!variant.isOfferingActive || !variant.canMarkActive}
            isLoading={setStatusMutation.isPending}
            disabledTip={
              variant.isOfferingActive
                ? `A ${meta.label.toLowerCase()} variant needs its bill of materials first.`
                : 'This offering is deactivated, so none of its variants are available. Activate the offering first.'
            }
            onCheckedChange={(isActive) => setStatusMutation.mutate({ id: variant.id, data: { isActive } })}
            ariaLabel={`Mark ${variant.code} active`}
          />
        }
        actions={
          <VariantHeaderActions
            permissions={PERMISSIONS}
            variant={variant}
            useSetTaxClass={binding.useSetOfferingVariantTaxClass}
            useClearTaxClass={binding.useClearOfferingVariantTaxClass}
            useUpdate={binding.useUpdateOfferingVariant}
          />
        }
      />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            content: <OverviewTab offering={offering} variant={variant} />,
          },
          {
            value: 'properties',
            label: 'Properties',
            permission: PERMISSIONS.properties.view,
            content: (
              <PropertiesTab
                permissions={PERMISSIONS}
                offering={offering}
                variant={variant}
                useOfferingProperties={binding.useOfferingProperties}
                useSetValues={binding.useSetOfferingVariantPropertyValues}
              />
            ),
          },
          {
            value: 'bom',
            label: 'Bill of Materials',
            count: counts?.bomLineCount,
            countLoading: countsLoading,
            permission: PERMISSIONS.variants.bom.view,
            content: (
              <BomTab
                permissions={PERMISSIONS}
                variant={variant}
                useBom={binding.useOfferingVariantBom}
                useAdd={binding.useAddOfferingVariantBomLine}
                useUpdate={binding.useUpdateOfferingVariantBomLine}
                useDelete={binding.useDeleteOfferingVariantBomLine}
                useAddSuggested={binding.useAddOfferingVariantSuggestedComponent}
                useCreateOfferingVariantInventoryItem={binding.useCreateOfferingVariantInventoryItem}
              />
            ),
          },
        ]}
      />
    </div>
  );
};
