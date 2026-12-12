import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Button } from '@vritti/quantum-ui/Button';
import { DateRangePicker } from '@vritti/quantum-ui/DateRangePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { windowAround } from '@vritti/quantum-ui/Timeline';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Trash2 } from 'lucide-react';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  useDeleteSourcingRule,
  useSourcingRuleUpdatePreview,
  useUpdateSourcingRule,
} from '@/hooks/site/inventory-items';
import {
  SOURCING_RULE_LABELS,
  type SourcingRule,
  SourcingRuleValues,
  type UpdateSourcingRuleFormData,
  updateSourcingRuleSchema,
} from '@/schemas/sourcing-rules';
import { SourcingRuleChangePreview } from '../components/SourcingRuleChangePreview';

const RULE_OPTIONS = Object.values(SourcingRuleValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_LABELS[rule],
}));

export interface EditedSourcingRule {
  ruleId: string;
  supplierName: string;
  rule: SourcingRule;
  validFrom: string | null;
  validTo: string | null;
}

interface EditSourcingRuleDialogProps {
  inventoryItemId: string;
  editing: EditedSourcingRule;
  today: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes one rule's rule or period, showing first what it changes; an allowed rule keeps its place in the order
export const EditSourcingRuleDialog: React.FC<EditSourcingRuleDialogProps> = ({
  inventoryItemId,
  editing,
  today,
  onSuccess,
  onCancel,
}) => {
  const confirm = useConfirm();
  const form = useForm<UpdateSourcingRuleFormData>({
    resolver: zodResolver(updateSourcingRuleSchema),
    defaultValues: { rule: editing.rule, validFrom: editing.validFrom, validTo: editing.validTo },
  });
  const [rule, validFrom, validTo] = useWatch({ control: form.control, name: ['rule', 'validFrom', 'validTo'] });
  const preview = useSourcingRuleUpdatePreview(inventoryItemId, editing.ruleId, { rule, validFrom, validTo });
  const updateMutation = useUpdateSourcingRule(inventoryItemId, { onSuccess });
  const deleteMutation = useDeleteSourcingRule(inventoryItemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      transformSubmit={(data) => ({ ruleId: editing.ruleId, data })}
      onCancel={onCancel}
    >
      <Select name="rule" label="Rule" options={RULE_OPTIONS} />
      <DateRangePicker fromName="validFrom" toName="validTo" label="Validity" fromClearable toClearable />
      <SourcingRuleChangePreview
        preview={preview.data}
        isLoading={preview.isLoading}
        window={windowAround(validFrom ?? editing.validFrom ?? today, 12)}
        today={today}
      />
      <DialogActions>
        <Button
          type="button"
          variant="destructive"
          className="me-auto"
          permission={SITE_INVENTORY_ITEMS.sourcingRules.delete}
          startAdornment={<Trash2 className="size-4" />}
          isLoading={deleteMutation.isPending}
          onClick={() => {
            void confirm({
              title: `Remove this rule for ${editing.supplierName}?`,
              description: 'Its period is left without a rule for this supplier; the others close up in the order.',
              confirmLabel: 'Remove',
              variant: 'destructive',
              onConfirm: () => deleteMutation.mutateAsync(editing.ruleId),
            });
          }}
        >
          Remove
        </Button>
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
