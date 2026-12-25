import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader } from '@vritti/quantum-ui/Card';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { DropdownMenu } from '@vritti/quantum-ui/DropdownMenu';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SortableDragHandle } from '@vritti/quantum-ui/Sortable';
import { CompactSwitch } from '@vritti/quantum-ui/Switch';
import { GripVertical, MoreVertical, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import type React from 'react';
import type { OfferingPropertyData } from '@/schemas/offerings';
import { PROPERTY_TYPE_LABELS, PropertyTypeValues } from '@/schemas/properties';
import { PropertyValuesForm } from '../forms/PropertyValuesForm';
import type { OfferingPermissions, UseSetOfferingPropertyValues, UseSetOfferingPropertyVariant } from '../types';

interface PropertyCardProps {
  permissions: OfferingPermissions;
  offeringId: string;
  property: OfferingPropertyData;
  useSetValues: UseSetOfferingPropertyValues;
  useSetVariant: UseSetOfferingPropertyVariant;
  onRemove: (property: OfferingPropertyData) => void;
}

// Names why a property cannot make variants, or returns nothing when it can
function variantBlocker(property: OfferingPropertyData): string | undefined {
  if (property.type === PropertyTypeValues.TEXT) return 'Free text cannot make variants. Use a value list.';
  if (property.isMultiValued) return 'A property that holds several values cannot make variants.';
  return undefined;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  permissions,
  offeringId,
  property,
  useSetValues,
  useSetVariant,
  onRemove,
}) => {
  const valuesDialog = useDialog();
  const setVariantMutation = useSetVariant();
  const setValuesMutation = useSetValues({ onSuccess: valuesDialog.close });
  const blocker = variantBlocker(property);
  const heldByVariants = property.values.some((value) => value.variantCount > 0);
  const takesSeveral = property.isVariant || property.isMultiValued;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex items-start gap-3">
          {property.isVariant && (
            <SortableDragHandle className="mt-0.5 grid size-5 cursor-grab place-items-center rounded text-muted-foreground hover:bg-muted">
              <GripVertical className="size-3.5" />
            </SortableDragHandle>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2 font-medium">
              {property.name}
              <span className="font-mono text-muted-foreground text-xs">{property.code}</span>
              <Badge variant="outline">{PROPERTY_TYPE_LABELS[property.type]}</Badge>
              {!property.isPropertyActive && <Badge variant="secondary">Inactive</Badge>}
            </div>
            <span className="text-muted-foreground text-xs">
              {property.categoryName === null
                ? 'Chosen on this offering'
                : `From the category ${property.categoryName}`}
            </span>
          </div>
        </div>
        <div className="flex flex-none items-center gap-3">
          <span className="flex items-center gap-2 text-sm">
            Makes variants
            <CompactSwitch
              checked={property.isVariant}
              permission={permissions.properties.edit}
              disabled={blocker !== undefined || (property.isVariant && heldByVariants) || setVariantMutation.isPending}
              disabledTip={blocker ?? 'Variants are made from this property. Remove those variants first.'}
              onCheckedChange={(isVariant) =>
                setVariantMutation.mutate({ offeringId, propertyId: property.propertyId, isVariant })
              }
              aria-label={`${property.name} makes variants`}
            />
          </span>
          <DropdownMenu
            trigger={{
              children: (
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground">
                  <MoreVertical className="size-4" />
                </Button>
              ),
            }}
            items={[
              {
                type: 'item',
                id: 'values',
                icon: Pencil,
                label: 'Edit Values',
                permission: permissions.properties.edit,
                onClick: valuesDialog.open,
              },
              {
                type: 'item',
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: permissions.properties.delete,
                disabled: !property.canRemove,
                onClick: () => onRemove(property),
              },
            ]}
          />
        </div>
      </CardHeader>

      <CardContent className="flex flex-wrap gap-2">
        {property.values.length === 0 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={valuesDialog.open}
            startAdornment={<Plus className="size-4" />}
            permission={permissions.properties.edit}
          >
            {property.isVariant ? 'Pick the values it comes in' : 'Set value'}
          </Button>
        ) : (
          property.values.map((value) => (
            <span
              key={value.id}
              className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-sm"
            >
              {value.value}
              {property.isVariant && value.code !== null && (
                <span className="font-mono text-muted-foreground text-xs">{value.code}</span>
              )}
            </span>
          ))
        )}
      </CardContent>

      <Dialog
        handle={valuesDialog}
        icon={Tags}
        title={property.name}
        description={
          property.isVariant
            ? 'Every value this offering comes in. A value its variants are made from cannot be taken out.'
            : 'What this offering holds. A variant can hold its own on its page.'
        }
        content={(close) => (
          <PropertyValuesForm
            property={property}
            takesSeveral={takesSeveral}
            held={property.values}
            mutation={setValuesMutation}
            toVariables={(entries) => ({ offeringId, propertyId: property.propertyId, ...entries })}
            onCancel={close}
          />
        )}
      />
    </Card>
  );
};
