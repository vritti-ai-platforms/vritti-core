import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetSupplierItemPurchasingData, useSupplierItemPurchasingData } from '@/hooks/purchasing-org/suppliers';
import {
  type SupplierItemPurchasingData,
  type SupplierItemPurchasingDataFormData,
  supplierItemPurchasingDataSchema,
} from '@/schemas/suppliers';

interface PurchasingDataDialogProps {
  supplierId: string;
  itemId: string;
  // The site whose own values these are; null for every site of the purchasing organization
  siteId: string | null;
  uomSymbol: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// The lead time and minimum order the purchasing organization buys a supplier item on, at one site or every site
export const PurchasingDataDialog: React.FC<PurchasingDataDialogProps> = (props) => {
  const { data } = useSupplierItemPurchasingData(props.supplierId, props.itemId, props.siteId);
  if (!data) return <Skeleton className="h-40 w-full" />;
  return <PurchasingDataForm {...props} data={data} />;
};

const PurchasingDataForm: React.FC<PurchasingDataDialogProps & { data: SupplierItemPurchasingData }> = ({
  supplierId,
  itemId,
  siteId,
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
  const fallsBackTo = siteId ? 'as for every site' : 'the default';

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(values) => ({
        siteId,
        leadTimeDays: values.leadTimeDays ?? null,
        minOrderQuantity: values.minOrderQuantity ?? null,
      })}
    >
      <FormSection title={siteId ? 'At This Site' : 'At Every Site'}>
        <TextField
          name="leadTimeDays"
          label="Lead Time (days)"
          type="number"
          integer
          min={0}
          max={365}
          placeholder={String(data.defaultLeadTimeDays)}
          description={`Empty uses ${data.defaultLeadTimeDays} days, ${fallsBackTo}`}
        />
        <TextField
          name="minOrderQuantity"
          label={`Minimum Order (${uomSymbol})`}
          type="number"
          positive
          placeholder={data.defaultMinOrderQuantity === null ? 'None' : String(data.defaultMinOrderQuantity)}
          description={
            data.defaultMinOrderQuantity === null
              ? `Empty means no minimum, ${fallsBackTo}`
              : `Empty uses ${data.defaultMinOrderQuantity}, ${fallsBackTo}`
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
