import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { useSelect } from '@vritti/quantum-ui/Select';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackagePlus } from 'lucide-react';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateOrderPackage } from '@/hooks/site/orders';
import {
  type CreatedOrderPackage,
  type NewOrderPackageFormData,
  newOrderPackageSchema,
  OWN_PACKAGING_OPTION,
  toCreateOrderPackagePayload,
} from '@/schemas/orders';

interface NewPackageDialogProps {
  orderId: string;
  onSuccess: (created: CreatedOrderPackage) => void;
  onCancel: () => void;
}

// Opens a new package on the order: in one of the organization's active packaging types, whose size and packaging
// material go into the package, or in the item's own packaging. Answers with the new package so scans can go into it
export const NewPackageDialog: React.FC<NewPackageDialogProps> = ({ orderId, onSuccess, onCancel }) => {
  const form = useForm<NewOrderPackageFormData>({ resolver: zodResolver(newOrderPackageSchema) });
  const createMutation = useCreateOrderPackage({ onSuccess: (response) => onSuccess(response.data) });
  const packagingTypes = useSelect({
    optionsEndpoint: 'commerce-api/select-api/packaging-types',
    fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
  });

  const options = [
    ...packagingTypes.options.map((option) => ({
      value: String(option.value),
      label: option.label,
      description: option.description,
    })),
    OWN_PACKAGING_OPTION,
  ];

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, ...toCreateOrderPackagePayload(data) })}
    >
      {packagingTypes.loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <RadioGroup
          name="packaging"
          label="Pack in"
          description="Active packaging types, set up under Packaging Types."
          options={options}
          variant="card"
        />
      )}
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
