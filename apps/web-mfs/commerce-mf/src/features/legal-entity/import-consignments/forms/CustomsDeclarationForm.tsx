import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  useCreateCustomsDeclaration,
  useImportWorkings,
  useUpdateCustomsDeclaration,
} from '@/hooks/legal-entity/import-consignments';
import { ExchangeRateUsageValues, useProposedExchangeRates } from '@/hooks/shared/useProposedExchangeRate';
import { DeliveryCostCategoryValues } from '@/schemas/delivery-costs';
import {
  type CustomsDeclaration,
  type CustomsDeclarationFormData,
  CustomsDutyPayerValues,
  customsDeclarationPayload,
  customsDeclarationSchema,
  type ImportConsignment,
} from '@/schemas/import-consignments';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { SupplierSelector } from '@/selectors/supplier';
import { rateOfRatio } from '@/utils/exchangeRatio';

interface CustomsDeclarationFormProps {
  consignment: Pick<ImportConsignment, 'id' | 'currencyCode' | 'declarationNumber'>;
  declaration?: CustomsDeclaration;
  onSuccess: () => void;
  onCancel: () => void;
}

// Drafts a consignment's customs declaration, or an amendment of the posted one, or changes a draft; what it charges is
// worked out for its date and rates
export const CustomsDeclarationForm: React.FC<CustomsDeclarationFormProps> = ({
  consignment,
  declaration,
  onSuccess,
  onCancel,
}) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const { data: workings } = useImportWorkings(consignment.id);
  const currencies = workings ? [...new Set([...Object.keys(workings.rates), ...workings.missingRates])].sort() : [];
  const form = useForm<CustomsDeclarationFormData>({
    resolver: zodResolver(customsDeclarationSchema),
    defaultValues: declaration
      ? {
          declarationNumber: declaration.declarationNumber,
          declarationDate: declaration.declarationDate,
          rates: Object.fromEntries(
            Object.entries(declaration.rates).map(([currencyCode, ratio]) => [currencyCode, rateOfRatio(ratio)]),
          ),
          paidBy: declaration.paidBy,
          agentSupplierId: declaration.agentSupplierId ?? undefined,
          notes: declaration.notes ?? '',
        }
      : {
          declarationNumber: consignment.declarationNumber ?? '',
          declarationDate: today,
          rates: {},
          paidBy: CustomsDutyPayerValues.IMPORTER,
          notes: '',
        },
  });
  const createMutation = useCreateCustomsDeclaration({ onSuccess });
  const updateMutation = useUpdateCustomsDeclaration({ onSuccess });
  const [declarationDate, paidBy] = useWatch({ control: form.control, name: ['declarationDate', 'paidBy'] });

  // Each rate starts from the customs rate on the declaration's date, until customs' own is typed
  const proposedRates = useProposedExchangeRates(
    ExchangeRateUsageValues.CUSTOMS,
    currencies.map((currencyCode) => ({ from: currencyCode, to: consignment.currencyCode })),
    declarationDate,
  );
  const proposed = JSON.stringify(currencies.map((currencyCode, index) => [currencyCode, proposedRates[index]]));
  useEffect(() => {
    for (const [currencyCode, rate] of JSON.parse(proposed) as [string, number | null][]) {
      const field = `rates.${currencyCode}` as const;
      if (rate === null || form.getFieldState(field).isDirty || declaration?.rates[currencyCode]) continue;
      form.setValue(field, rate);
    }
  }, [proposed, form, declaration]);

  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Declaration">
          <TextField name="declarationNumber" label="Declaration Number" placeholder="e.g. 7654321" />
          <DatePicker name="declarationDate" label="Date" />
          <TextArea name="notes" label="Notes" rows={2} />
        </FormSection>
        {currencies.length > 0 && (
          <FormSection title="Customs Exchange Rates" description="The rates customs published for the date.">
            {currencies.map((currencyCode) => (
              <TextField
                key={currencyCode}
                name={`rates.${currencyCode}`}
                label={`1 ${currencyCode} in ${consignment.currencyCode}`}
                type="number"
                positive
                nonZero
                placeholder="e.g. 83.25"
              />
            ))}
          </FormSection>
        )}
        <FormSection title="Payment" contentClassName="flex flex-col gap-4">
          <RadioGroup
            name="paidBy"
            label="Who pays customs?"
            options={[
              { value: CustomsDutyPayerValues.IMPORTER, label: 'We pay customs ourselves' },
              { value: CustomsDutyPayerValues.AGENT, label: 'A customs agent pays and bills it to us' },
            ]}
          />
          {paidBy === CustomsDutyPayerValues.AGENT && (
            <SupplierSelector
              name="agentSupplierId"
              mode={SupplierPickerModeValues.BILLER}
              category={DeliveryCostCategoryValues.CUSTOMS}
              label="Customs Agent"
              placeholder="Select customs agent"
              required
            />
          )}
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {declaration ? 'Save Changes' : 'Create Draft'}
        </Button>
      </DialogActions>
    </>
  );

  return declaration ? (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        consignmentId: consignment.id,
        declarationId: declaration.id,
        data: customsDeclarationPayload(data),
      })}
    >
      {body}
    </Form>
  ) : (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ consignmentId: consignment.id, data: customsDeclarationPayload(data) })}
    >
      {body}
    </Form>
  );
};
