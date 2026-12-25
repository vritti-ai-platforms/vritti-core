import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDataDialog } from '@vritti/quantum-ui/hooks';
import { Pencil, Tags } from 'lucide-react';
import type React from 'react';
import {
  detailPropertiesOf,
  type OfferingData,
  type OfferingPropertyData,
  type OfferingVariantData,
} from '@/schemas/offerings';
import { PropertiesSkeleton } from '../../../components/PropertiesSkeleton';
import { PropertyValuesForm } from '../../../forms/PropertyValuesForm';
import type { OfferingPermissions, UseOfferingProperties, UseSetOfferingVariantPropertyValues } from '../../../types';

interface PropertiesTabProps {
  useOfferingProperties: UseOfferingProperties;
  useSetValues: UseSetOfferingVariantPropertyValues;
  permissions: OfferingPermissions;
  offering: OfferingData;
  variant: OfferingVariantData;
}

export const PropertiesTab: React.FC<PropertiesTabProps> = ({
  useOfferingProperties,
  useSetValues,
  permissions,
  offering,
  variant,
}) => {
  const { data: properties = [], isLoading } = useOfferingProperties(variant.offeringId);
  const valuesDialog = useDataDialog<OfferingPropertyData>();
  const setMutation = useSetValues({ onSuccess: valuesDialog.close });
  const detailProperties = detailPropertiesOf(properties);

  const header = (
    <p className="max-w-xl text-muted-foreground text-sm">
      What describes this variant. It shows what "{offering.name}" holds unless you give the variant its own value.
    </p>
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <PropertiesSkeleton />
      </div>
    );
  }

  if (detailProperties.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Empty
          icon={<Tags />}
          title="No properties to set"
          description={`"${offering.name}" has no describing properties yet. Add one on the offering's Properties tab or on its category.`}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {header}

      {detailProperties.map((property) => {
        const own = variant.propertyValues.filter((entry) => entry.propertyId === property.propertyId);
        const shown = own.length > 0 ? own.map((entry) => entry.value) : property.values.map((entry) => entry.value);
        return (
          <Card key={property.propertyId}>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle>{property.name}</CardTitle>
                <span className="text-muted-foreground text-xs">
                  {own.length > 0 ? "This variant's own value" : 'From the offering'}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                startAdornment={<Pencil className="size-3.5" />}
                permission={permissions.variants.setProperties}
                onClick={() => valuesDialog.open(property)}
              >
                Set Value
              </Button>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {shown.length === 0 ? (
                <span className="text-muted-foreground text-sm">Not set</span>
              ) : (
                shown.map((value) => (
                  <span key={value} className="inline-flex rounded-md border bg-card px-2.5 py-1 text-sm">
                    {value}
                  </span>
                ))
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog
        handle={valuesDialog}
        icon={Tags}
        title="Set Value"
        description="Only this variant changes. Clear it to show what the offering holds again."
        render={(close, property) => (
          <PropertyValuesForm
            property={property}
            takesSeveral={property.isMultiValued}
            held={[]}
            mutation={setMutation}
            toVariables={(entries) => ({ variantId: variant.id, propertyId: property.propertyId, ...entries })}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
