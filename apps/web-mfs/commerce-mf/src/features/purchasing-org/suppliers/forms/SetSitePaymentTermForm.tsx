import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetSitePaymentTerm } from '@/hooks/purchasing-org/suppliers';
import {
  type SetSitePaymentTermFormData,
  type SupplierSitePaymentTerm,
  setSitePaymentTermSchema,
} from '@/schemas/supplier-po-enrollments';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { SiteSelector } from '@/selectors/site';

interface SetSitePaymentTermFormProps {
  supplierId: string;
  supplyingSiteId: string;
  // The site's own term being changed, its site fixed; none when setting one for a site
  current?: SupplierSitePaymentTerm;
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the payment term one receiving site's orders from one of our own sites carry
export const SetSitePaymentTermForm: React.FC<SetSitePaymentTermFormProps> = ({
  supplierId,
  supplyingSiteId,
  current,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<SetSitePaymentTermFormData>({
    resolver: zodResolver(setSitePaymentTermSchema),
    defaultValues: current ? { siteId: current.siteId, paymentTermId: current.paymentTermId } : {},
  });
  const setMutation = useSetSitePaymentTerm(supplierId, { onSuccess });

  return (
    <Form form={form} mutation={setMutation} onCancel={onCancel}>
      <SiteSelector
        name="siteId"
        label="Site"
        ofOtherCompanyThanSiteId={supplyingSiteId}
        disabled={current !== undefined}
      />
      <PaymentTermSelector name="paymentTermId" label="Payment Term" />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
