import { Button } from '@vritti/quantum-ui/Button';
import { DateRangePicker } from '@vritti/quantum-ui/DateRangePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { windowAround } from '@vritti/quantum-ui/Timeline';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSourcingRules, useSourcingRulesAddPreview } from '@/hooks/site/inventory-items';
import {
  type AddSourcingRulesFormData,
  addSourcingRulesSchema,
  SOURCING_RULE_LABELS,
  SourcingRuleValues,
} from '@/schemas/sourcing-rules';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';
import { SourcingRuleChangePreview } from '../components/SourcingRuleChangePreview';

const RULE_OPTIONS = Object.values(SourcingRuleValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_LABELS[rule],
}));

export interface AddSourcingRulesPrefill {
  supplierIds?: string[];
  validFrom?: string | null;
  validTo?: string | null;
}

interface AddSourcingRulesDialogProps {
  inventoryItemId: string;
  today: string;
  prefill?: AddSourcingRulesPrefill;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a rule for each picked supplier over the period, showing first what it changes: an allowed supplier new to the
// order goes last, and each supplier's rules the period overlaps are cut around it
export const AddSourcingRulesDialog: React.FC<AddSourcingRulesDialogProps> = ({
  inventoryItemId,
  today,
  prefill,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddSourcingRulesFormData>({
    resolver: zodResolver(addSourcingRulesSchema),
    defaultValues: {
      supplierIds: prefill?.supplierIds ?? [],
      rule: SourcingRuleValues.ALLOWED,
      validFrom: prefill?.validFrom ?? null,
      validTo: prefill?.validTo ?? null,
    },
  });
  const [supplierIds, rule, validFrom, validTo] = useWatch({
    control: form.control,
    name: ['supplierIds', 'rule', 'validFrom', 'validTo'],
  });
  const preview = useSourcingRulesAddPreview(inventoryItemId, {
    supplierIds: supplierIds ?? [],
    rule,
    validFrom,
    validTo,
  });
  const addMutation = useAddSourcingRules(inventoryItemId, { onSuccess });

  return (
    <Form form={form} mutation={addMutation} onCancel={onCancel}>
      <SupplierSelector
        name="supplierIds"
        label="Suppliers"
        placeholder="Select suppliers"
        mode={SupplierPickerModeValues.ITEM}
        inventoryItemId={inventoryItemId}
        multiple
      />
      <Select name="rule" label="Rule" options={RULE_OPTIONS} />
      <DateRangePicker fromName="validFrom" toName="validTo" label="Validity (optional)" fromClearable toClearable />
      {supplierIds && supplierIds.length > 0 && (
        <SourcingRuleChangePreview
          preview={preview.data}
          isLoading={preview.isLoading}
          window={windowAround(validFrom ?? today, 12)}
          today={today}
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Rule
        </Button>
      </DialogActions>
    </Form>
  );
};
