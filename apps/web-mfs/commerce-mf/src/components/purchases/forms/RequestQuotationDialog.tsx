import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import type { SelectOption } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  type PurchaseDetail,
  type RequestPurchaseQuotationFormData,
  requestPurchaseQuotationSchema,
} from '@/schemas/purchases';
import type { ProcessingPurchasesBinding } from '../bindings';
import type { PurchaseQuotationLink } from '../types';

interface RequestQuotationDialogProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  onSuccess: (quotation: PurchaseQuotationLink) => void;
  onCancel: () => void;
}

// Opens a draft quotation for a supplier with a line for each item still to allocate that the supplier supplies at the
// site, priced and posted in Quotations
export const RequestQuotationDialog: React.FC<RequestQuotationDialogProps> = ({
  binding,
  purchase,
  onSuccess,
  onCancel,
}) => {
  const { SupplierSelector } = binding.processing;
  const [supplierName, setSupplierName] = useState('');
  const form = useForm<RequestPurchaseQuotationFormData>({ resolver: zodResolver(requestPurchaseQuotationSchema) });
  const requestMutation = binding.processing.useRequestQuotation({
    onSuccess: (response, variables) =>
      onSuccess({ supplierId: variables.supplierId, supplierName, quotationId: response.data.quotationId }),
  });

  return (
    <Form
      form={form}
      mutation={requestMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: purchase.id, supplierId: data.supplierId })}
    >
      <SupplierSelector
        name="supplierId"
        description="A supplier of the purchasing organization; those set up for its items still to allocate are marked"
        forPurchaseId={purchase.id}
        purchasingOrganizationId={purchase.purchasingOrganizationId}
        onOptionSelect={(option: SelectOption | null) => setSupplierName(option?.label ?? '')}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Requesting...">
          Request Quotation
        </Button>
      </DialogActions>
    </Form>
  );
};
