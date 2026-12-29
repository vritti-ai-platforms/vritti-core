import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useRecordDutyPayment } from '@/hooks/legal-entity/import-consignments';
import { type CustomsDeclaration, type DutyPaymentFormData, dutyPaymentSchema } from '@/schemas/import-consignments';

interface DutyPaymentFormProps {
  consignmentId: string;
  declaration: CustomsDeclaration;
  onSuccess: () => void;
  onCancel: () => void;
}

// Records when we paid customs ourselves
export const DutyPaymentForm: React.FC<DutyPaymentFormProps> = ({
  consignmentId,
  declaration,
  onSuccess,
  onCancel,
}) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const form = useForm<DutyPaymentFormData>({
    resolver: zodResolver(dutyPaymentSchema),
    defaultValues: {
      paidOn: declaration.paidOn === null ? today : declaration.paidOn,
      paymentReference: declaration.paymentReference ?? '',
    },
  });
  const paymentMutation = useRecordDutyPayment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={paymentMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        consignmentId,
        declarationId: declaration.id,
        data: { paidOn: data.paidOn, paymentReference: data.paymentReference.trim() || null },
      })}
    >
      <DatePicker name="paidOn" label="Paid On" />
      <TextField name="paymentReference" label="Reference" placeholder="e.g. TR-6 challan 2041187" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Record Payment
        </Button>
      </DialogActions>
    </Form>
  );
};
