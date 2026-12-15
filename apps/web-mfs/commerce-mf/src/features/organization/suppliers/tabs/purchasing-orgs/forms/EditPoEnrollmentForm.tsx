import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBuyingTermsSections } from '@/components/suppliers/useBuyingTermsSections';
import { useUpdateSupplierPoEnrollment } from '@/hooks/organization/suppliers';
import {
  type BuyingTermsFormData,
  buyingTermsFormValues,
  buyingTermsSchema,
  type SupplierPoEnrollment,
  toBuyingTermsPayload,
} from '@/schemas/supplier-po-enrollments';

interface EditPoEnrollmentFormProps {
  enrollment: SupplierPoEnrollment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a supplier's buying terms in one of the organization's purchasing orgs
export const EditPoEnrollmentForm: React.FC<EditPoEnrollmentFormProps> = ({ enrollment, onSuccess, onCancel }) => {
  const form = useForm<BuyingTermsFormData>({
    resolver: zodResolver(buyingTermsSchema),
    defaultValues: buyingTermsFormValues(enrollment),
  });
  const updateMutation = useUpdateSupplierPoEnrollment({ onSuccess });
  const termsSections = useBuyingTermsSections(
    form,
    { partyId: enrollment.partyId, partyType: enrollment.partyType, isInternal: !!enrollment.supplyingSite },
    enrollment,
  );

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: enrollment.supplierId,
        purchasingOrganizationId: enrollment.purchasingOrganizationId,
        data: toBuyingTermsPayload(data),
      })}
    >
      {termsSections}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Terms
        </Button>
      </DialogActions>
    </Form>
  );
};
