import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateImportValueRule, useUpdateImportValueRule } from '@/hooks/organization/import-rules';
import {
  type CreateImportValueRuleFormData,
  createImportValueRuleSchema,
  type ImportValueRule,
  importValueRulePayload,
  type UpdateImportValueRuleFormData,
  updateImportValueRuleSchema,
} from '@/schemas/import-rules';

interface FormActions {
  onSuccess: () => void;
  onCancel: () => void;
}

// What a country counts besides the goods; a plain fragment so <Form> wires each field by name
function countedFields(includesFreight: boolean, includesInsurance: boolean) {
  return (
    <>
      <Switch
        name="includesFreight"
        label="Counts Freight"
        description="The freight to the country is charged duty too"
      />
      {includesFreight && (
        <TextField
          name="assumedFreightPercent"
          label="Freight When Not Known (% of Goods)"
          type="number"
          positive
          decimals={4}
          placeholder="e.g. 20"
          description="Leave empty when the actual freight is always required"
        />
      )}
      <Switch
        name="includesInsurance"
        label="Counts Insurance"
        description="The insurance of the goods on their way is charged duty too"
      />
      {includesInsurance && (
        <TextField
          name="assumedInsurancePercent"
          label="Insurance When Not Known (% of Goods)"
          type="number"
          positive
          decimals={4}
          placeholder="e.g. 1.125"
          description="Leave empty when the actual insurance is always required"
        />
      )}
    </>
  );
}

// Sets what a country counts in the value it charges import duty on
export const AddImportValueRuleForm: React.FC<FormActions> = ({ onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<CreateImportValueRuleFormData>({
    resolver: zodResolver(createImportValueRuleSchema),
    defaultValues: { countryCode: orgCountryCode, includesFreight: true, includesInsurance: true },
  });
  const [includesFreight, includesInsurance] = useWatch({
    control: form.control,
    name: ['includesFreight', 'includesInsurance'],
  });
  const createMutation = useCreateImportValueRule({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ countryCode: data.countryCode, ...importValueRulePayload(data) })}
    >
      <ISOCountrySelector name="countryCode" />
      {countedFields(includesFreight, includesInsurance)}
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

// Changes what a country counts in the value it charges import duty on
export const EditImportValueRuleForm: React.FC<FormActions & { rule: ImportValueRule }> = ({
  rule,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateImportValueRuleFormData>({
    resolver: zodResolver(updateImportValueRuleSchema),
    defaultValues: {
      includesFreight: rule.includesFreight,
      includesInsurance: rule.includesInsurance,
      assumedFreightPercent: rule.assumedFreightPercent,
      assumedInsurancePercent: rule.assumedInsurancePercent,
    },
  });
  const [includesFreight, includesInsurance] = useWatch({
    control: form.control,
    name: ['includesFreight', 'includesInsurance'],
  });
  const updateMutation = useUpdateImportValueRule({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: rule.id, data: importValueRulePayload(data) })}
    >
      {countedFields(includesFreight, includesInsurance)}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
