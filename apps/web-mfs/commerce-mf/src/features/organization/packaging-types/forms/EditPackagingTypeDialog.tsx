import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdatePackagingType } from '@/hooks/organization/packaging-types';
import {
  type PackagingTypeData,
  type PackagingTypeFormData,
  packagingTypeFormSchema,
  toPackagingTypeForm,
} from '@/schemas/packaging-types';

interface EditPackagingTypeDialogProps {
  packagingType: PackagingTypeData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditPackagingTypeDialog: React.FC<EditPackagingTypeDialogProps> = ({
  packagingType,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<PackagingTypeFormData>({
    resolver: zodResolver(packagingTypeFormSchema),
    defaultValues: toPackagingTypeForm(packagingType),
  });

  const updateMutation = useUpdatePackagingType({ onSuccess });

  // Fields sit directly inside Form, which binds only the named fields among its own children
  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: packagingType.id, data })}
    >
      <FormSection title="Details" contentClassName="block">
        <div className="grid grid-cols-2 gap-4">
          <TextField name="code" label="Code" placeholder="e.g. box-m" />
          <TextField name="name" label="Name" placeholder="e.g. Medium box" />
        </div>
      </FormSection>

      <FormSection
        title="Size"
        description="The outside size of one package. The packer can still change it when sealing."
        contentClassName="block"
      >
        <div className="grid grid-cols-3 gap-4">
          <TextField name="length" label="Length (cm)" type="number" positive step="0.001" placeholder="e.g. 30" />
          <TextField name="width" label="Width (cm)" type="number" positive step="0.001" placeholder="e.g. 20" />
          <TextField name="height" label="Height (cm)" type="number" positive step="0.001" placeholder="e.g. 15" />
        </div>
      </FormSection>

      <FormSection title="Status" contentClassName="block">
        <Switch
          name="isActive"
          label="Active"
          description="Inactive packaging types can't be picked for new packages"
        />
      </FormSection>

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
