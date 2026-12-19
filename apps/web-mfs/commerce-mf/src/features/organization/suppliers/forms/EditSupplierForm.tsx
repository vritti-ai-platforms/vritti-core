import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateSupplier } from '@/hooks/organization/suppliers';
import { type SupplierDetail, type UpdateSupplierFormData, updateSupplierSchema } from '@/schemas/suppliers';

interface EditSupplierFormProps {
  supplier: SupplierDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditSupplierForm: React.FC<EditSupplierFormProps> = ({ supplier, onSuccess, onCancel }) => {
  const form = useForm<UpdateSupplierFormData>({
    resolver: zodResolver(updateSupplierSchema),
    defaultValues: { code: supplier.code, notes: supplier.notes ?? '' },
  });

  const updateMutation = useUpdateSupplier({ onSuccess });
  const isInternal = supplier.supplyingSite !== null;

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: supplier.id, data: isInternal ? { notes: data.notes } : data })}
    >
      <div className="grid grid-cols-1 gap-4">
        {isInternal ? (
          <TextField name="code" label="Code" disabled description="Follows the site's code" />
        ) : (
          <TextField name="code" label="Code" placeholder="e.g. medico-distributors" />
        )}
        <TextArea name="notes" label="Notes" placeholder="Optional notes" rows={3} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
