import { Button } from '@vritti/quantum-ui/Button';
import { DateRangePicker } from '@vritti/quantum-ui/DateRangePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateSourcingRules } from '@/hooks/site/inventory-items';
import {
  type ItemSourcingRuleTableRow,
  SOURCING_RULE_KIND_LABELS,
  SourcingRuleKindValues,
  type UpdateSourcingRulesFormData,
  updateSourcingRulesSchema,
} from '@/schemas/sourcing-rules';

const RULE_OPTIONS = Object.values(SourcingRuleKindValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_KIND_LABELS[rule],
}));

interface EditSourcingRulesDialogProps {
  inventoryItemId: string;
  rules: ItemSourcingRuleTableRow[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the rule and validity of one or more of the item's sourcing rules at the site; one rule starts from its own
export const EditSourcingRulesDialog: React.FC<EditSourcingRulesDialogProps> = ({
  inventoryItemId,
  rules,
  onSuccess,
  onCancel,
}) => {
  const [single] = rules.length === 1 ? rules : [];
  const form = useForm<UpdateSourcingRulesFormData>({
    resolver: zodResolver(updateSourcingRulesSchema),
    defaultValues: {
      rule: single?.rule ?? SourcingRuleKindValues.ALLOWED,
      validFrom: single?.validFrom ?? null,
      validTo: single?.validTo ?? null,
    },
  });
  const updateMutation = useUpdateSourcingRules(inventoryItemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        ids: rules.map((rule) => rule.id),
        rule: data.rule,
        validFrom: data.validFrom ?? null,
        validTo: data.validTo ?? null,
      })}
    >
      <Select name="rule" label="Rule" options={RULE_OPTIONS} />
      <DateRangePicker fromName="validFrom" toName="validTo" label="Validity (optional)" fromClearable toClearable />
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
