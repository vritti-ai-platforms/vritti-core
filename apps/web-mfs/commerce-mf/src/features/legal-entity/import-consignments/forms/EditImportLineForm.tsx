import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateImportLine } from '@/hooks/legal-entity/import-consignments';
import {
  type ImportConsignmentLine,
  type UpdateImportLineFormData,
  updateImportLineSchema,
} from '@/schemas/import-consignments';

interface EditImportLineFormProps {
  consignmentId: string;
  line: ImportConsignmentLine;
  onSuccess: () => void;
  onCancel: () => void;
}

// Corrects what goods are declared as and where they are from
export const EditImportLineForm: React.FC<EditImportLineFormProps> = ({ consignmentId, line, onSuccess, onCancel }) => {
  const form = useForm<UpdateImportLineFormData>({
    resolver: zodResolver(updateImportLineSchema),
    defaultValues: {
      commodityCode: line.commodityCode ?? '',
      originCountryCode: line.originCountryCode ?? undefined,
    },
  });
  const updateMutation = useUpdateImportLine({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        consignmentId,
        lineId: line.id,
        data: { commodityCode: data.commodityCode || null, originCountryCode: data.originCountryCode ?? null },
      })}
    >
      <TextField name="commodityCode" label="Commodity Code" placeholder="e.g. 84131190" />
      <ISOCountrySelector name="originCountryCode" label="Made In" clearable />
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
