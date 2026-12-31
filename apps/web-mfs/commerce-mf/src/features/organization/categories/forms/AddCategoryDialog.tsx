import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateCategory } from '@/hooks/organization/categories';
import {
  type CategoryFormData,
  CategoryRoleLabels,
  CategoryRoleValues,
  categoryFormResolver,
} from '@/schemas/categories';
import { CategorySelector } from '@/selectors/category';
import { TaxClassSelector } from '@/selectors/tax-class';

const roleOptions = Object.values(CategoryRoleValues).map((value) => ({ value, label: CategoryRoleLabels[value] }));

interface AddCategoryDialogProps {
  defaultParentId?: string | null;
  onSuccess: (id: string) => void;
  onCancel: () => void;
}

export const AddCategoryDialog: React.FC<AddCategoryDialogProps> = ({
  defaultParentId = null,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CategoryFormData>({
    resolver: categoryFormResolver,
    defaultValues: {
      name: '',
      parentId: defaultParentId,
      categoryRole: CategoryRoleValues.CATEGORY,
      sortOrder: 1,
      isActive: true,
      defaultTaxClassId: null,
    },
  });

  const createMutation = useCreateCategory({ onSuccess: (response) => onSuccess(response.data.id) });

  const watchedParentId = form.watch('parentId');
  const isLeaf = form.watch('categoryRole') === CategoryRoleValues.CATEGORY;

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data: CategoryFormData) => ({
        ...data,
        parentId: data.parentId || null,
        defaultTaxClassId: data.defaultTaxClassId || null,
      })}
    >
      <TextField name="name" label="Name" placeholder="e.g. Electronics" />
      <CategorySelector
        label="Parent Category"
        name="parentId"
        placeholder="None (root category)"
        value={watchedParentId ?? undefined}
        disabled={!!defaultParentId}
        role={CategoryRoleValues.GROUP}
        clearable
      />
      <Select
        name="categoryRole"
        label="Role"
        options={roleOptions}
        description="A Group holds sub-categories; a Category holds inventory items"
      />
      {isLeaf && <TaxClassSelector name="defaultTaxClassId" />}
      <TextField name="sortOrder" label="Sort Order" type="number" placeholder="1" />
      <Switch
        name="isActive"
        label="Active"
        description="Inactive categories don't appear in item assignment dropdowns"
      />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Category
        </Button>
      </DialogActions>
    </Form>
  );
};
