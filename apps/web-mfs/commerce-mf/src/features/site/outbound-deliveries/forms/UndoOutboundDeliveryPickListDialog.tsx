import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useUndoOutboundDeliveryPickList } from '@/hooks/site/outbound-deliveries';
import { LocationRoleValues } from '@/schemas/locations';
import {
  MATERIAL_RETURN_OPTIONS,
  type OutboundDeliveryPackage,
  type OutboundDeliveryPackageMaterial,
  restockMaterialDefaults,
  toMaterialReturns,
  type UndoOutboundDeliveryPickListFormData,
  undoOutboundDeliveryPickListSchema,
} from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';

interface UndoOrderPickListDialogProps {
  deliveryId: string;
  packages: OutboundDeliveryPackage[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sends an delivery back to Waiting when its packages hold packaging material, each going back to stock or wasted
export const UndoOutboundDeliveryPickListDialog: React.FC<UndoOrderPickListDialogProps> = ({
  deliveryId,
  packages,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const materials = new Map<string, { pkg: OutboundDeliveryPackage; material: OutboundDeliveryPackageMaterial }>(
    packages.flatMap((pkg) => pkg.materials.map((material) => [material.id, { pkg, material }] as const)),
  );
  const form = useForm<UndoOutboundDeliveryPickListFormData>({
    resolver: zodResolver(undoOutboundDeliveryPickListSchema),
    defaultValues: {
      materials: [...materials.values()].map(({ material }) => ({
        materialId: material.id,
        ...restockMaterialDefaults(material.sourceLocationId),
      })),
    },
  });
  const materialFields = useFieldArray({ control: form.control, name: 'materials' });
  const outcomes = form.watch('materials');
  const undoMutation = useUndoOutboundDeliveryPickList({ onSuccess });

  return (
    <Form
      form={form}
      mutation={undoMutation}
      onCancel={onCancel}
      fieldMapping={Object.fromEntries(
        materialFields.fields.map((_, index) => [
          `materialReturns.${index}.restockLocationId`,
          `materials.${index}.restockLocationId`,
        ]),
      )}
      transformSubmit={(data) => ({ id: deliveryId, materialReturns: toMaterialReturns(data) })}
    >
      <div className="flex flex-col gap-3">
        {materialFields.fields.map((field, index) => {
          const entry = materials.get(field.materialId);
          return (
            <div key={field.id} className="flex flex-col gap-3 rounded-lg border p-3">
              <div className="flex flex-col gap-1">
                <Typography variant="body2" className="font-medium">
                  {entry?.material.name}
                </Typography>
                {entry && (
                  <Typography variant="caption" intent="muted">
                    {`${fmt.number(entry.material.quantity).primary}${entry.material.uomSymbol ? ` ${entry.material.uomSymbol}` : ''} in Package ${entry.pkg.sequence} (${entry.pkg.label})`}
                  </Typography>
                )}
              </div>
              <RadioGroup
                name={`materials.${index}.outcome`}
                label="What to do with it"
                options={MATERIAL_RETURN_OPTIONS}
                orientation="horizontal"
              />
              {outcomes[index]?.outcome === 'RESTOCK' && (
                <LocationSelector
                  name={`materials.${index}.restockLocationId`}
                  label="Storage location"
                  placeholder="Where it goes back"
                  roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
                />
              )}
            </div>
          );
        })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Moving back...">
          Back to Waiting
        </Button>
      </DialogActions>
    </Form>
  );
};
