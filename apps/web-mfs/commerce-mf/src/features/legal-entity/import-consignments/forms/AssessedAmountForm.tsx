import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetAssessedCharge, useSetDeclaredValue } from '@/hooks/legal-entity/import-consignments';
import {
  type AssessedAmountFormData,
  assessedAmountSchema,
  type ImportConsignment,
} from '@/schemas/import-consignments';

interface AssessedAmountFormProps {
  consignment: Pick<ImportConsignment, 'id' | 'currencyCode'>;
  declarationId: string;
  // The customs value of a line, or one charge on it
  target: { lineId: string } | { chargeId: string };
  amount: CurrencyValue | null;
  onSuccess: () => void;
  onCancel: () => void;
}

// Enters what customs took a line's value or one of its charges to be
export const AssessedAmountForm: React.FC<AssessedAmountFormProps> = ({
  consignment,
  declarationId,
  target,
  amount,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AssessedAmountFormData>({
    resolver: zodResolver(assessedAmountSchema),
    defaultValues: { amount: amount ?? undefined },
  });
  const valueMutation = useSetDeclaredValue({ onSuccess });
  const chargeMutation = useSetAssessedCharge({ onSuccess });
  const ref = { consignmentId: consignment.id, declarationId };

  const body = (
    <>
      <CurrencyField name="amount" label="Amount" currencyCode={consignment.currencyCode} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Amount
        </Button>
      </DialogActions>
    </>
  );

  // The schema has already required the amount by the time the form submits
  return 'lineId' in target ? (
    <Form
      form={form}
      mutation={valueMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ ...ref, lineId: target.lineId, customsValue: data.amount as CurrencyValue })}
    >
      {body}
    </Form>
  ) : (
    <Form
      form={form}
      mutation={chargeMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ ...ref, chargeId: target.chargeId, assessedAmount: data.amount as CurrencyValue })}
    >
      {body}
    </Form>
  );
};
