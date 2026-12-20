import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  useDeleteOutboundDeliveryPackage,
  useRemoveOutboundDeliveryPackageMaterial,
  useUpdateOutboundDeliveryPackageMaterial,
} from '@/hooks/site/outbound-deliveries';
import { LocationRoleValues } from '@/schemas/locations';
import {
  MATERIAL_RETURN_OPTIONS,
  type OutboundDeliveryPackage,
  type OutboundDeliveryPackageMaterial,
  type RestockMaterialFormData,
  restockMaterialDefaults,
  restockMaterialSchema,
  toRestockLocationId,
} from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';
import { amountText } from '../../components/outbound-delivery-packing';

export type RestockAction =
  | { kind: 'remove'; material: OutboundDeliveryPackageMaterial }
  | { kind: 'lower'; material: OutboundDeliveryPackageMaterial; quantity: number }
  | { kind: 'deletePackage' };

interface RestockMaterialDialogProps {
  deliveryId: string;
  pkg: OutboundDeliveryPackage;
  action: RestockAction;
  onSuccess: () => void;
  onCancel: () => void;
}

const SUBMIT_LABELS: Record<RestockAction['kind'], { text: string; loading: string }> = {
  remove: { text: 'Remove Material', loading: 'Removing...' },
  lower: { text: 'Use Less', loading: 'Saving...' },
  deletePackage: { text: 'Delete Package', loading: 'Deleting...' },
};

// Takes packaging material back out of a package: one material, part of one, or all of it as the package is deleted.
// It goes back to a storage location at the site, starting at the one it came from, or is written off as wasted
export const RestockMaterialDialog: React.FC<RestockMaterialDialogProps> = ({
  deliveryId,
  pkg,
  action,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const materials = action.kind === 'deletePackage' ? pkg.materials : [action.material];
  const sourceLocationId = materials.find((material) => material.sourceLocationId)?.sourceLocationId ?? null;
  const sourceNames = [...new Set(materials.flatMap((material) => material.sourceLocationName ?? []))];
  const form = useForm<RestockMaterialFormData>({
    resolver: zodResolver(restockMaterialSchema),
    defaultValues: restockMaterialDefaults(sourceLocationId),
  });
  const isRestock = form.watch('outcome') === 'RESTOCK';
  const deleteMutation = useDeleteOutboundDeliveryPackage({ onSuccess });
  const removeMutation = useRemoveOutboundDeliveryPackageMaterial({ onSuccess });
  const updateMutation = useUpdateOutboundDeliveryPackageMaterial({ onSuccess });

  const taken = (material: OutboundDeliveryPackageMaterial, quantity: number) =>
    `${amountText(fmt, quantity, material.uomSymbol)} × ${material.name}`;
  const returned =
    action.kind === 'deletePackage'
      ? materials.map((material) => taken(material, material.quantity)).join(', ')
      : taken(
          action.material,
          action.kind === 'lower'
            ? new Decimal(action.material.quantity).minus(action.quantity).toNumber()
            : action.material.quantity,
        );

  // Each way out of the package has its own call; the restock choice is the same for all of them
  const handleSubmit = (data: RestockMaterialFormData) => {
    const restockLocationId = toRestockLocationId(data);
    const target = { id: deliveryId, packageId: pkg.id };
    if (action.kind === 'deletePackage') return deleteMutation.mutateAsync({ ...target, restockLocationId });
    if (action.kind === 'remove') {
      return removeMutation.mutateAsync({ ...target, materialId: action.material.id, restockLocationId });
    }
    return updateMutation.mutateAsync({
      ...target,
      materialId: action.material.id,
      quantity: action.quantity,
      restockLocationId,
    });
  };

  return (
    <Form form={form} onSubmit={handleSubmit} onCancel={onCancel}>
      <div className="flex flex-col gap-1 rounded-lg border px-3 py-2">
        <Typography variant="caption" intent="muted">
          {action.kind === 'deletePackage' ? 'Its packaging material' : 'Taken out of the package'}
        </Typography>
        <Typography variant="body2">{returned}</Typography>
      </div>
      <RadioGroup
        name="outcome"
        label="What to do with it"
        options={MATERIAL_RETURN_OPTIONS}
        orientation="horizontal"
      />
      {isRestock && (
        <LocationSelector
          name="restockLocationId"
          label="Storage Location"
          placeholder="Where it goes back"
          description={
            sourceNames.length > 0 ? `It came from ${sourceNames.join(', ')}.` : 'A storage location at this site.'
          }
          roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button
          type="submit"
          variant={action.kind === 'lower' ? 'default' : 'destructive'}
          loadingText={SUBMIT_LABELS[action.kind].loading}
        >
          {action.kind === 'deletePackage' ? `Delete Package ${pkg.sequence}` : SUBMIT_LABELS[action.kind].text}
        </Button>
      </DialogActions>
    </Form>
  );
};
