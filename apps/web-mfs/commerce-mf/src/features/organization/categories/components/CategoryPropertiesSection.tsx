import { ORG_CATEGORIES } from '@vritti/commerce-permissions/categories';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { PermissionGate } from '@vritti/quantum-ui/PermissionGate';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Plus, Tags, X } from 'lucide-react';
import type React from 'react';
import { useCategoryProperties, useRemoveCategoryProperty } from '@/hooks/organization/categories';
import type { CategoryPropertyData } from '@/schemas/categories';
import { PROPERTY_TYPE_LABELS } from '@/schemas/properties';
import { AddCategoryPropertyDialog } from '../forms/AddCategoryPropertyDialog';

interface CategoryPropertiesSectionProps {
  categoryId: string;
  categoryName: string;
}

// Lists the properties a category's offerings get, its own and those from the categories above it
export const CategoryPropertiesSection: React.FC<CategoryPropertiesSectionProps> = ({ categoryId, categoryName }) => {
  const confirm = useConfirm();
  const addDialog = useDialog();
  const { data: properties = [], isLoading } = useCategoryProperties(categoryId);
  const removeMutation = useRemoveCategoryProperty();

  const handleRemove = (property: CategoryPropertyData) => {
    void confirm({
      title: `Remove "${property.propertyName}"?`,
      description: `Offerings in ${categoryName} and the categories below it stop showing it. What they hold is kept and shown again if you add it back.`,
      confirmLabel: 'Remove',
      variant: 'destructive',
      onConfirm: () => removeMutation.mutateAsync({ categoryId, id: property.id }),
    });
  };

  return (
    <PermissionGate permission={ORG_CATEGORIES.properties.view}>
      <div>
        <div className="mb-3 flex items-center justify-between gap-4">
          <Typography variant="overline" intent="muted">
            Properties ({properties.length})
          </Typography>
          <Button
            size="sm"
            variant="outline"
            startAdornment={<Plus className="size-4" />}
            onClick={addDialog.open}
            permission={ORG_CATEGORIES.properties.add}
          >
            Add Property
          </Button>
        </div>

        {isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : properties.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No properties yet. Add the ones every offering in this category should have, such as Brand or Weight.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {properties.map((property) => (
              <span
                key={property.id}
                className="inline-flex items-center gap-1.5 rounded-md border bg-card py-1 pr-1 pl-2.5 text-sm"
              >
                {property.propertyName}
                <Badge variant="outline">{PROPERTY_TYPE_LABELS[property.propertyType]}</Badge>
                {property.isInherited && <Badge variant="secondary">From {property.categoryName}</Badge>}
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 text-muted-foreground"
                  aria-label={`Remove ${property.propertyName}`}
                  permission={ORG_CATEGORIES.properties.delete}
                  disabled={property.isInherited}
                  disabledTip={`It comes from ${property.categoryName}. Remove it there.`}
                  onClick={() => handleRemove(property)}
                >
                  <X className="size-3.5" />
                </Button>
              </span>
            ))}
          </div>
        )}

        <Dialog
          handle={addDialog}
          icon={Tags}
          title="Add Property"
          description={`Every offering in ${categoryName} and the categories below it gets this property.`}
          content={(close) => (
            <AddCategoryPropertyDialog
              categoryId={categoryId}
              excludeIds={properties.map((property) => property.propertyId)}
              onSuccess={close}
              onCancel={close}
            />
          )}
        />
      </div>
    </PermissionGate>
  );
};
