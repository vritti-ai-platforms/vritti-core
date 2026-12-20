import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackagePlus } from 'lucide-react';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateOutboundDeliveryPackage } from '@/hooks/site/outbound-deliveries';
import {
  type CreatedOutboundDeliveryPackage,
  type NewOutboundDeliveryPackageFormData,
  newOutboundDeliveryPackageSchema,
  PACKING_IN_OPTIONS,
  PackingInValues,
  toCreateOutboundDeliveryPackagePayload,
} from '@/schemas/outbound-deliveries';
import { PackagingTypeSelector } from '@/selectors/packaging-type';

interface NewPackageDialogProps {
  deliveryId: string;
  onSuccess: (created: CreatedOutboundDeliveryPackage) => void;
  onCancel: () => void;
}

// Opens a new package on the delivery: in one of the organization's active packaging types, whose size and packaging
// material go into the package, or in the item's own packaging. Answers with the new package so scans can go into it
export const NewPackageDialog: React.FC<NewPackageDialogProps> = ({ deliveryId, onSuccess, onCancel }) => {
  const form = useForm<NewOutboundDeliveryPackageFormData>({
    resolver: zodResolver(newOutboundDeliveryPackageSchema),
    defaultValues: { packingIn: PackingInValues.PACKAGING_TYPE },
  });
  const packingIn = useWatch({ control: form.control, name: 'packingIn' });
  const createMutation = useCreateOutboundDeliveryPackage({ onSuccess: (response) => onSuccess(response.data) });

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: deliveryId, ...toCreateOutboundDeliveryPackagePayload(data) })}
    >
      <RadioGroup name="packingIn" label="Pack in" options={PACKING_IN_OPTIONS} variant="card" />
      {packingIn === PackingInValues.PACKAGING_TYPE && <PackagingTypeSelector name="packagingTypeId" />}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating..." startAdornment={<PackagePlus className="size-4" />}>
          Create Package
        </Button>
      </DialogActions>
    </Form>
  );
};
