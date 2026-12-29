import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { parseISO } from '@vritti/quantum-ui/date-fns';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateQuotation } from '@/hooks/purchasing-org/quotations';
import { type CreatedQuotation, type CreateQuotationFormData, createQuotationSchema } from '@/schemas/quotations';
import { currenciesDefaultFirst, SupplierPickerModeValues } from '@/schemas/suppliers';
import { type SupplierPickerOption, SupplierSelector } from '@/selectors/supplier';

interface CreateQuotationFormProps {
  // The supplier it starts with, such as one a link from the supplier's page carries
  supplierId?: string;
  onSuccess: (quotation: CreatedQuotation) => void;
  onCancel: () => void;
}

// Records a supplier's quotation as a draft, in one of the currencies the purchasing organization orders from it in
export const CreateQuotationForm: React.FC<CreateQuotationFormProps> = ({ supplierId, onSuccess, onCancel }) => {
  const form = useForm<CreateQuotationFormData>({
    resolver: zodResolver(createQuotationSchema),
    defaultValues: { supplierId, quotationNumber: '', note: '' },
  });
  const validFrom = useWatch({ control: form.control, name: 'validFrom' });
  // The supplier picker's state: the supplier picked, whose order currencies the quotation can be in
  const supplierPicker = useContextState<SupplierPickerOption>({});
  const supplier = supplierPicker.selectedOption;
  const supplierCurrencies = supplier ? currenciesDefaultFirst(supplier.additionals) : [];
  const createMutation = useCreateQuotation({ onSuccess: (response) => onSuccess(response.data) });

  // A newly picked supplier starts the quotation in its order currency
  const handleSupplierSelect = (option: SupplierPickerOption | null) => {
    if (option) form.setValue('currencyCode', option.additionals.currencyCode, { shouldValidate: true });
    else form.resetField('currencyCode');
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        quotationNumber: data.quotationNumber,
        quotationDate: data.quotationDate,
        currencyCode: data.currencyCode,
        validFrom: data.validFrom,
        validTo: data.validTo || null,
        note: data.note || null,
      })}
    >
      <FormSection title="Supplier">
        <SupplierSelector
          name="supplierId"
          mode={SupplierPickerModeValues.QUOTATION}
          context={supplierPicker}
          onOptionSelect={handleSupplierSelect}
        />
        <CurrencySelector
          name="currencyCode"
          includeCodes={supplierCurrencies}
          disabled={supplierCurrencies.length < 2}
          disabledTip={
            supplierCurrencies.length
              ? `You buy from this supplier only in ${supplierCurrencies[0]}`
              : 'Select a supplier first'
          }
          placeholder={supplierCurrencies.length ? 'Select currency' : 'Select a supplier first'}
        />
      </FormSection>

      <FormSection title="Quotation">
        <TextField name="quotationNumber" label="Quotation Number" placeholder="e.g. SBD-Q-0411" />
        <DatePicker name="quotationDate" label="Quotation Date" />
      </FormSection>

      <FormSection title="Validity">
        <DatePicker name="validFrom" label="Valid From" />
        <DatePicker
          name="validTo"
          label="Valid To"
          minDate={validFrom ? parseISO(validFrom) : undefined}
          placeholder="No end date"
        />
      </FormSection>

      <FormSection title="Note" contentClassName="block">
        <TextArea name="note" label="Note" placeholder="e.g. Negotiated terms, contact" />
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Create Quotation
        </Button>
      </DialogActions>
    </Form>
  );
};
