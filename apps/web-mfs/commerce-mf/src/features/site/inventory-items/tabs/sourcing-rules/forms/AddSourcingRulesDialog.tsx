import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DateRangePicker } from '@vritti/quantum-ui/DateRangePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddSourcingRules, useSourcingRulesAddPreview } from '@/hooks/site/inventory-items';
import {
  type AddSourcingRulesFormData,
  addSourcingRulesSchema,
  SOURCING_RULE_KIND_LABELS,
  SourcingRuleKindValues,
} from '@/schemas/sourcing-rules';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';

const RULE_OPTIONS = Object.values(SourcingRuleKindValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_KIND_LABELS[rule],
}));

interface AddSourcingRulesDialogProps {
  inventoryItemId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds the item's sourcing rules at the site for the picked suppliers, saying first which preferred supplier a new
// preferred rule takes over from
export const AddSourcingRulesDialog: React.FC<AddSourcingRulesDialogProps> = ({
  inventoryItemId,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddSourcingRulesFormData>({
    resolver: zodResolver(addSourcingRulesSchema),
    defaultValues: { supplierIds: [], rule: SourcingRuleKindValues.ALLOWED },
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
      {preview.data && supplierIds && supplierIds.length > 0 && (
        <Alert
          variant={
            preview.data.replacedPreferredSupplierName || preview.data.notOrderableSupplierNames.length > 0
              ? 'warning'
              : 'default'
          }
          title={`${pluralize('sourcing rule', preview.data.newCount, true)} to add`}
          description={[
            preview.data.existingCount > 0
              ? `Already set for ${pluralize('supplier', preview.data.existingCount, true)}; those stay as they are.`
              : '',
            preview.data.replacedPreferredSupplierName
              ? `${preview.data.replacedPreferredSupplierName} stops being preferred.`
              : '',
            preview.data.notOrderableSupplierNames.length > 0
              ? `Not enrolled in a purchasing org of this site yet, so not orderable from until enrolled: ${preview.data.notOrderableSupplierNames.join(', ')}.`
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Sourcing Rules
        </Button>
      </DialogActions>
    </Form>
  );
};
