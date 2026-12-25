import { Alert } from '@vritti/quantum-ui/Alert';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Select } from '@vritti/quantum-ui/Select';
import type React from 'react';
import { useState } from 'react';
import type { OfferingPropertyData, OfferingVariantData } from '@/schemas/offerings';
import { PropertyValuesForm } from '../../../forms/PropertyValuesForm';
import type { UseBulkSetOfferingVariantsPropertyValues } from '../../../types';

interface BulkSetVariantsPropertyDialogProps {
  useSet: UseBulkSetOfferingVariantsPropertyValues;
  offeringId: string;
  properties: OfferingPropertyData[];
  variants: OfferingVariantData[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets one describing property across the selected variants: pick the property, then enter what they all hold
export const BulkSetVariantsPropertyDialog: React.FC<BulkSetVariantsPropertyDialogProps> = ({
  useSet,
  offeringId,
  properties,
  variants,
  onSuccess,
  onCancel,
}) => {
  const [propertyId, setPropertyId] = useState<string>();
  const setMutation = useSet({ onSuccess });
  const property = properties.find((entry) => entry.propertyId === propertyId);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <Alert
        variant="default"
        title={`${pluralize('variant', variants.length, true)} will hold exactly what you enter`}
        description="Only this property changes. Whatever these variants hold for other properties is left alone."
      />

      <Select
        label="Property"
        placeholder="Select a property"
        value={propertyId}
        onChange={(value: unknown) => setPropertyId(typeof value === 'string' ? value : undefined)}
        options={properties.map((entry) => ({ value: entry.propertyId, label: entry.name }))}
      />

      {property && (
        <PropertyValuesForm
          key={property.propertyId}
          property={property}
          takesSeveral={property.isMultiValued}
          held={[]}
          mutation={setMutation}
          toVariables={(entries) => ({
            offeringId,
            ids: variants.map((variant) => variant.id),
            propertyId: property.propertyId,
            ...entries,
          })}
          onCancel={onCancel}
        />
      )}
    </div>
  );
};
