import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useUpdateOrderStatus } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import { type OrderData } from '@/schemas/orders';
import {
  type CancelOrderFormData,
  cancelOrderSchema,
  MATERIAL_RETURN_OPTIONS,
  type OutboundDeliveryPackage,
  type OutboundDeliveryPackageMaterial,
  restockMaterialDefaults,
  toMaterialReturns,
} from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';

interface CancelOrderDialogProps {
  order: OrderData;
  packages: OutboundDeliveryPackage[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Cancels an order before it is handed over when its packages hold packaging material: each material goes back to a
// storage location at the site, starting at the one it came from, or is written off as wasted
export const CancelOrderDialog: React.FC<CancelOrderDialogProps> = ({ order, packages, onSuccess, onCancel }) => {
  const fmt = useFormatters();
  const materials = new Map<string, { pkg: OutboundDeliveryPackage; material: OutboundDeliveryPackageMaterial }>(
    packages.flatMap((pkg) => pkg.materials.map((material) => [material.id, { pkg, material }] as const)),
  );
  const form = useForm<CancelOrderFormData>({
    resolver: zodResolver(cancelOrderSchema),
    defaultValues: {
      materials: [...materials.values()].map(({ material }) => ({
        materialId: material.id,
        ...restockMaterialDefaults(material.sourceLocationId),
      })),
    },
  });
  const materialFields = useFieldArray({ control: form.control, name: 'materials' });
  const outcomes = form.watch('materials');
  const statusMutation = useUpdateOrderStatus({ onSuccess });

  return (
    <Form
      form={form}
      mutation={statusMutation}
      onCancel={onCancel}
      fieldMapping={Object.fromEntries(
        materialFields.fields.map((_, index) => [
          `materialReturns.${index}.restockLocationId`,
          `materials.${index}.restockLocationId`,
        ]),
      )}
      transformSubmit={(data) => ({
        id: order.id,
        status: 'CANCELLED_BEFORE_FULFILLMENT' as const,
        materialReturns: toMaterialReturns(data),
      })}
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
          Keep Order
        </Button>
        <Button type="submit" variant="destructive" loadingText="Cancelling...">
          Cancel Order
        </Button>
      </DialogActions>
    </Form>
  );
};
