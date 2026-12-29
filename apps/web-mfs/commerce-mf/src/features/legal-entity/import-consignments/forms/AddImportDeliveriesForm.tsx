import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useAddImportDeliveries } from '@/hooks/legal-entity/import-consignments';
import {
  type AddImportDeliveriesFormData,
  addImportDeliveriesSchema,
  type ImportConsignment,
} from '@/schemas/import-consignments';
import { ImportableInboundDeliverySelector } from '@/selectors/importable-inbound-delivery';

interface AddImportDeliveriesFormProps {
  consignment: Pick<ImportConsignment, 'id' | 'siteId'>;
  onSuccess: () => void;
  onCancel: () => void;
}

// Puts more deliveries of the consignment's site on it
export const AddImportDeliveriesForm: React.FC<AddImportDeliveriesFormProps> = ({
  consignment,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddImportDeliveriesFormData>({
    resolver: zodResolver(addImportDeliveriesSchema),
    defaultValues: { inboundDeliveryIds: [] },
  });
  const addMutation = useAddImportDeliveries({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ consignmentId: consignment.id, inboundDeliveryIds: data.inboundDeliveryIds })}
    >
      <ImportableInboundDeliverySelector name="inboundDeliveryIds" siteId={consignment.siteId} multiple clearable />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Deliveries
        </Button>
      </DialogActions>
    </Form>
  );
};
