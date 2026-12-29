import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useCreateSupplier } from '@/hooks/organization/suppliers';
import { CompanyPickerModeValues } from '@/schemas/companies';
import { PersonPickerModeValues } from '@/schemas/people';
import { SitePickerModeValues } from '@/schemas/sites';
import {
  type CreateSupplierFormData,
  createSupplierSchema,
  NEW_SUPPLIER_TYPE_OPTIONS,
  type NewSupplierType,
  NewSupplierTypeValues,
  SupplierKindValues,
} from '@/schemas/suppliers';
import { CompanySelector, type LegalEntityCompanyOption } from '@/selectors/company';
import { PersonSelector } from '@/selectors/person';
import { SiteSelector } from '@/selectors/site';

interface AddSupplierDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddSupplierDialog: React.FC<AddSupplierDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateSupplierFormData>({
    resolver: zodResolver(createSupplierSchema),
    defaultValues: {
      kind: SupplierKindValues.EXTERNAL,
      code: '',
      notes: '',
      purchasingBlocked: false,
      postingBlocked: false,
      isActive: true,
      isCarrier: false,
      isCustomsAgent: false,
      isInsurer: false,
    },
  });

  // Which picker shows; a company or person is an outside supplier, a site of ours an internal one
  const [supplierType, setSupplierType] = useState<NewSupplierType>(NewSupplierTypeValues.COMPANY);
  const isSite = supplierType === NewSupplierTypeValues.SITE;
  // The legal entity whose company is picked, whose sites the site picker offers
  const companyPicker = useContextState<LegalEntityCompanyOption>({});
  const legalEntityId = companyPicker.selectedOption?.additionals.legalEntityId;
  const createMutation = useCreateSupplier({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-6">
        <FormSection title="Supplier" contentClassName="block">
          <div className="flex flex-col gap-4">
            <RadioGroup
              label="Supplier Type"
              orientation="horizontal"
              options={NEW_SUPPLIER_TYPE_OPTIONS}
              value={supplierType}
              onValueChange={(value) => {
                const type = NEW_SUPPLIER_TYPE_OPTIONS.find((option) => option.value === value);
                if (!type) return;
                setSupplierType(type.value);
                form.setValue(
                  'kind',
                  type.value === NewSupplierTypeValues.SITE ? SupplierKindValues.INTERNAL : SupplierKindValues.EXTERNAL,
                );
                form.resetField('partyId');
                form.resetField('siteId');
              }}
            />
            {supplierType === NewSupplierTypeValues.COMPANY && (
              <CompanySelector name="partyId" mode={CompanyPickerModeValues.NOT_SUPPLIER} />
            )}
            {supplierType === NewSupplierTypeValues.PERSON && (
              <PersonSelector name="partyId" mode={PersonPickerModeValues.NOT_SUPPLIER} />
            )}
            {isSite && (
              <CompanySelector
                name="partyId"
                mode={CompanyPickerModeValues.LEGAL_ENTITY}
                context={companyPicker}
                onChange={() => form.resetField('siteId')}
              />
            )}
            {isSite && (
              <SiteSelector
                key={legalEntityId}
                name="siteId"
                mode={SitePickerModeValues.ORGANIZATION}
                notInternalSupplier
                legalEntityId={legalEntityId}
                disabled={!legalEntityId}
                label="Site"
                placeholder={legalEntityId ? 'Select site' : 'Pick the legal entity first'}
                description="Supplies our other sites by stock transfer, under the site's code"
              />
            )}
          </div>
        </FormSection>

        <FormSection title="Details" contentClassName="block">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isSite && <TextField name="code" label="Code" placeholder="e.g. medico-distributors" />}
            <Switch name="isActive" label="Active" description="Inactive suppliers are hidden from procurement" />
            {!isSite && (
              <Switch
                name="isCarrier"
                label="Carrier"
                description="Can bill the freight of orders from other suppliers"
              />
            )}
            {!isSite && (
              <Switch
                name="isCustomsAgent"
                label="Customs Agent"
                description="Can bill the customs of orders from other suppliers"
              />
            )}
            {!isSite && (
              <Switch
                name="isInsurer"
                label="Insurer"
                description="Can bill the insurance of goods from other suppliers"
              />
            )}
            <div className="sm:col-span-2">
              <TextArea name="notes" label="Notes" />
            </div>
          </div>
        </FormSection>

        <FormSection title="Central Blocks" contentClassName="block">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Switch
              name="purchasingBlocked"
              label="Purchasing Blocked"
              description="No purchasing organization buys from this supplier"
            />
            <Switch
              name="postingBlocked"
              label="Posting Blocked"
              description="No legal entity posts this supplier's invoices or payments"
            />
          </div>
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Add Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
