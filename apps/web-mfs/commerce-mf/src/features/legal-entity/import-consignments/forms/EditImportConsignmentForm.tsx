import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateImportConsignment } from '@/hooks/legal-entity/import-consignments';
import {
  type ImportConsignment,
  importConsignmentPayload,
  type UpdateImportConsignmentFormData,
  updateImportConsignmentSchema,
} from '@/schemas/import-consignments';
import { importConsignmentFields } from './CreateImportConsignmentForm';

interface EditImportConsignmentFormProps {
  consignment: ImportConsignment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how a consignment travels and what it was bought under
export const EditImportConsignmentForm: React.FC<EditImportConsignmentFormProps> = ({
  consignment,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateImportConsignmentFormData>({
    resolver: zodResolver(updateImportConsignmentSchema),
    defaultValues: {
      deliveryTerms: consignment.deliveryTerms,
      deliveryTermsPlace: consignment.deliveryTermsPlace ?? '',
      transportDocumentNumber: consignment.transportDocumentNumber ?? '',
      expectedArrivalDate: consignment.expectedArrivalDate,
      notes: consignment.notes ?? '',
    },
  });
  const updateMutation = useUpdateImportConsignment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: consignment.id, data: importConsignmentPayload(data) })}
    >
      {importConsignmentFields()}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
