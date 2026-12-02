import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useAddSupplierOrderContact } from '@/hooks/organization/suppliers';
import { PersonPickerModeValues } from '@/schemas/people';
import {
  type AddSupplierOrderContactFormData,
  addSupplierOrderContactSchema,
  type SupplierDetail,
} from '@/schemas/suppliers';
import { PersonSelector } from '@/selectors/person';

interface AddOrderContactDialogProps {
  supplier: SupplierDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddOrderContactDialog: React.FC<AddOrderContactDialogProps> = ({ supplier, onSuccess, onCancel }) => {
  const form = useForm<AddSupplierOrderContactFormData>({
    resolver: zodResolver(addSupplierOrderContactSchema),
  });
  const addMutation = useAddSupplierOrderContact({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ supplierId: supplier.id, personId: data.personId })}
    >
      <PersonSelector
        name="personId"
        label="Contact"
        mode={PersonPickerModeValues.CONTACT_OF}
        companyId={supplier.partyId}
        placeholder="Select a contact"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Order Contact
        </Button>
      </DialogActions>
    </Form>
  );
};
