import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Pencil, Receipt } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { OfferingsBinding } from './bindings';
import { EditOfferingDialog } from './forms/EditOfferingDialog';
import { SetTaxClassDialog } from './forms/SetTaxClassDialog';
import { OverviewTab } from './tabs/OverviewTab';
import { PropertiesTab } from './tabs/properties/PropertiesTab';
import { VariantsTab } from './tabs/variants/VariantsTab';

interface OfferingDetailProps {
  binding: OfferingsBinding;
}

export const OfferingDetail: React.FC<OfferingDetailProps> = ({ binding }) => {
  const { permissions: PERMISSIONS } = binding;
  const { id } = useSlugParams('slug');
  const { data: offering } = binding.useOffering(id);
  const { data: counts, isLoading: countsLoading } = binding.useOfferingCounts(id);
  const navigate = useNavigate();
  const editDialog = useDialog();
  const taxClassDialog = useDialog();
  const deleteMutation = binding.useDeleteOffering();
  const setStatusMutation = binding.useSetOfferingStatus();

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title={offering.name}
        description={offering.code}
        titleSlot={
          <StatusSwitch
            size="md"
            checked={offering.isActive}
            permission={PERMISSIONS.toggle}
            disabled={!offering.canMarkActive}
            isLoading={setStatusMutation.isPending}
            disabledTip="Generate a variant first"
            onCheckedChange={(isActive) => setStatusMutation.mutate({ id: offering.id, isActive })}
            ariaLabel={`Mark ${offering.name} active`}
          />
        }
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              startAdornment={<Receipt className="size-4" />}
              onClick={taxClassDialog.open}
              permission={PERMISSIONS.setTaxClass}
            >
              Change Tax Class
            </Button>
            <Button
              variant="outline"
              size="sm"
              startAdornment={<Pencil className="size-4" />}
              onClick={editDialog.open}
              permission={PERMISSIONS.edit}
            >
              Edit
            </Button>
          </div>
        }
      />

      <Tabs
        routeParam="tab"
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            content: <OverviewTab offering={offering} />,
          },
          {
            value: 'properties',
            label: 'Properties',
            permission: PERMISSIONS.properties.view,
            content: (
              <PropertiesTab
                permissions={PERMISSIONS}
                offering={offering}
                useOfferingProperties={binding.useOfferingProperties}
                useAdd={binding.useAddOfferingProperty}
                useSetValues={binding.useSetOfferingPropertyValues}
                useSetVariant={binding.useSetOfferingPropertyVariant}
                useReorder={binding.useReorderOfferingVariantOptions}
                useRemove={binding.useRemoveOfferingProperty}
              />
            ),
          },
          {
            value: 'variants',
            label: 'Variants',
            count: counts?.variantCount,
            countLoading: countsLoading,
            permission: PERMISSIONS.variants.view,
            content: (
              <VariantsTab
                permissions={PERMISSIONS}
                offering={offering}
                useOfferingVariantsTable={binding.useOfferingVariantsTable}
                useOfferingProperties={binding.useOfferingProperties}
                useCreateOfferingVariant={binding.useCreateOfferingVariant}
                useDelete={binding.useDeleteOfferingVariant}
                useBulkDelete={binding.useBulkDeleteOfferingVariants}
                useUpdate={binding.useUpdateOfferingVariant}
                useMarkActive={binding.useMarkOfferingVariantsActive}
                useMarkInactive={binding.useMarkOfferingVariantsInactive}
                useBulkSetTaxClass={binding.useBulkSetOfferingVariantsTaxClass}
                useBulkClearTaxClass={binding.useBulkClearOfferingVariantsTaxClass}
                useBulkSetProperty={binding.useBulkSetOfferingVariantsPropertyValues}
                tableKey={binding.variantsTableKey(offering.id)}
                tableSlug={binding.variantsTableSlug(offering.id)}
                exportEndpoint={binding.variantsExportEndpoint(offering.id)}
              />
            ),
          },
        ]}
      />

      <DangerZone
        title="Delete this offering"
        description="This action cannot be undone. What it holds for its properties will be removed with it."
        buttonText="Delete Offering"
        permission={PERMISSIONS.delete}
        confirm={{
          title: `Delete "${offering.name}"?`,
          description:
            'The offering and what it holds for its properties will be permanently removed. This cannot be undone.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(offering.id, { onSuccess: () => navigate('..') })}
        disabled={!offering.canDelete}
        warning={
          offering.variantCount > 0
            ? `This offering has ${pluralize('variant', offering.variantCount, true)}. Delete them first.`
            : 'This offering belongs to a wider scope. Switch to the workspace that owns it.'
        }
        showWarning={!offering.canDelete}
      />

      <Dialog
        handle={taxClassDialog}
        icon={Receipt}
        title="Change Tax Class"
        description={`Applies to ${offering.name} and its variants`}
        content={(close) => (
          <SetTaxClassDialog
            useSet={binding.useSetOfferingTaxClass}
            offering={offering}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={editDialog}
        icon={Pencil}
        title="Edit Offering"
        description="Fulfilment type is fixed. Changing the code only affects SKUs derived from here on."
        content={(close) => (
          <EditOfferingDialog
            offering={offering}
            useUpdate={binding.useUpdateOffering}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
