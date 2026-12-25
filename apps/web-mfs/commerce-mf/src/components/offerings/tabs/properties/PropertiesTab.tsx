import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { SortableItem, SortableList } from '@vritti/quantum-ui/Sortable';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Plus, Tags } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import {
  detailPropertiesOf,
  type OfferingData,
  type OfferingPropertyData,
  variantOptionsOf,
} from '@/schemas/offerings';
import { CodeOrderStrip } from '../../components/CodeOrderStrip';
import { PropertiesSkeleton } from '../../components/PropertiesSkeleton';
import { PropertyCard } from '../../components/PropertyCard';
import type {
  OfferingPermissions,
  UseAddOfferingProperty,
  UseOfferingProperties,
  UseRemoveOfferingProperty,
  UseReorderOfferingVariantOptions,
  UseSetOfferingPropertyValues,
  UseSetOfferingPropertyVariant,
} from '../../types';
import { AddOfferingPropertyDialog } from './forms/AddOfferingPropertyDialog';

interface PropertiesTabProps {
  useOfferingProperties: UseOfferingProperties;
  useAdd: UseAddOfferingProperty;
  useSetValues: UseSetOfferingPropertyValues;
  useSetVariant: UseSetOfferingPropertyVariant;
  useReorder: UseReorderOfferingVariantOptions;
  useRemove: UseRemoveOfferingProperty;
  permissions: OfferingPermissions;
  offering: OfferingData;
}

export const PropertiesTab: React.FC<PropertiesTabProps> = ({
  permissions,
  offering,
  useOfferingProperties,
  useAdd,
  useSetValues,
  useSetVariant,
  useReorder,
  useRemove,
}) => {
  const confirm = useConfirm();
  const addDialog = useDialog();
  const { data: properties = [], isLoading } = useOfferingProperties(offering.id);
  const reorderMutation = useReorder();
  const removeMutation = useRemove();
  const variantProperties = properties.filter((property) => property.isVariant);
  const detailProperties = detailPropertiesOf(properties);

  const handleRemove = useCallback(
    (property: OfferingPropertyData) => {
      void confirm({
        title: `Remove "${property.name}"?`,
        description:
          'The property is taken off this offering. What it holds is kept and shown again if you add it back.',
        confirmLabel: 'Remove',
        variant: 'destructive',
        onConfirm: () => removeMutation.mutateAsync({ offeringId: offering.id, propertyId: property.propertyId }),
      });
    },
    [confirm, removeMutation, offering.id],
  );

  const addButton = (
    <Button
      onClick={addDialog.open}
      startAdornment={<Plus className="size-4" />}
      permission={permissions.properties.add}
    >
      Add Property
    </Button>
  );

  const addPropertyDialog = (
    <Dialog
      handle={addDialog}
      icon={Tags}
      title="Add Property"
      description="For a property only this offering needs. One every offering of a category needs is added on the category."
      content={(close) => (
        <AddOfferingPropertyDialog
          offeringId={offering.id}
          excludeIds={properties.map((property) => property.propertyId)}
          useAdd={useAdd}
          onSuccess={close}
          onCancel={close}
        />
      )}
    />
  );

  const header = (
    <div className="flex items-start justify-between gap-4">
      <p className="max-w-xl text-muted-foreground text-sm">
        What describes this offering. Switch on Makes variants for the properties it is sold in several versions of,
        such as a size or a colour.
      </p>
      <div className="flex flex-none gap-2">{addButton}</div>
    </div>
  );

  const card = (property: OfferingPropertyData) => (
    <PropertyCard
      permissions={permissions}
      offeringId={offering.id}
      property={property}
      useSetValues={useSetValues}
      useSetVariant={useSetVariant}
      onRemove={handleRemove}
    />
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <PropertiesSkeleton />
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Empty
          icon={<Tags />}
          title="No properties yet"
          description="Add a property such as Size or Brand, or attach properties to this offering's category."
          action={addButton}
        />
        {addPropertyDialog}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {header}

      {variantProperties.length > 0 && (
        <>
          <Typography variant="overline" intent="muted">
            Variant Options
          </Typography>
          <CodeOrderStrip offering={offering} options={variantOptionsOf(properties)} />
          <SortableList
            items={variantProperties.map((property) => ({ ...property, id: property.propertyId }))}
            onReorder={(next) =>
              reorderMutation.mutate({ offeringId: offering.id, propertyIds: next.map((item) => item.propertyId) })
            }
            className="flex flex-col gap-3"
          >
            {variantProperties.map((property) => (
              <SortableItem key={property.propertyId} id={property.propertyId}>
                {card(property)}
              </SortableItem>
            ))}
          </SortableList>
        </>
      )}

      {detailProperties.length > 0 && (
        <>
          <Typography variant="overline" intent="muted">
            Details
          </Typography>
          <div className="flex flex-col gap-3">
            {detailProperties.map((property) => (
              <div key={property.propertyId}>{card(property)}</div>
            ))}
          </div>
        </>
      )}

      {addPropertyDialog}
    </div>
  );
};
