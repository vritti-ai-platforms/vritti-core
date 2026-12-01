import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetSupplierItemPurchasingData } from '@/hooks/purchasing-org/suppliers';
import {
  type SupplierItemPurchasingData,
  type SupplierItemPurchasingDataFormData,
  supplierItemPurchasingDataSchema,
} from '@/schemas/suppliers';

interface EditPurchasingDataFormProps {
  supplierId: string;
  itemId: string;
  uomSymbol: string;
  data: SupplierItemPurchasingData;
  onSuccess: () => void;
  onCancel: () => void;
}

// The purchasing organization's own lead time and minimum order for a supplier item; an empty field follows the
// organization default
export const EditPurchasingDataForm: React.FC<EditPurchasingDataFormProps> = ({
  supplierId,
  itemId,
  uomSymbol,
  data,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SupplierItemPurchasingDataFormData>({
    resolver: zodResolver(supplierItemPurchasingDataSchema),
    defaultValues: {
      leadTimeDays: data.leadTimeDays ?? undefined,
      minOrderQuantity: data.minOrderQuantity ?? undefined,
    },
  });
  const setMutation = useSetSupplierItemPurchasingData(supplierId, itemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(values) => ({
        leadTimeDays: values.leadTimeDays ?? null,
        minOrderQuantity: values.minOrderQuantity ?? null,
      })}
    >
      <FormSection title="In This Purchasing Organization">
        <TextField
          name="leadTimeDays"
          label="Lead Time (days)"
          type="number"
          integer
          min={0}
          max={365}
          placeholder={String(data.defaultLeadTimeDays)}
          description={`Empty follows the organization default of ${data.defaultLeadTimeDays} days`}
        />
        <TextField
          name="minOrderQuantity"
          label={`Minimum Order (${uomSymbol})`}
          type="number"
          positive
          placeholder={data.defaultMinOrderQuantity === null ? 'None' : String(data.defaultMinOrderQuantity)}
          description={
            data.defaultMinOrderQuantity === null
              ? 'Empty follows the organization default of none'
              : `Empty follows the organization default of ${data.defaultMinOrderQuantity}`
          }
        />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
