import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateCustomer, useSetCustomerBlocked, useUpdateCustomer } from '@/hooks/sales-org/customers';
import {
  type BlockCustomerFormData,
  blockCustomerSchema,
  type CreateCustomerFormData,
  type CustomerData,
  CustomerPartyTypeValues,
  CustomerTaxLiabilityValues,
  createCustomerSchema,
  customerPartyTypeOptions,
  customerTaxLiabilityOptions,
  type UpdateCustomerFormData,
  updateCustomerSchema,
} from '@/schemas/customers';
import { CompanySelector } from '@/selectors/company';
import { DistributionChannelSelector } from '@/selectors/distribution-channel';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { PersonSelector } from '@/selectors/person';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Makes a company or a person a customer through one channel, with the terms they are sold to on
export const AddCustomerDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateCustomerFormData>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: { partyType: CustomerPartyTypeValues.COMPANY, taxLiability: CustomerTaxLiabilityValues.LIABLE },
  });
  const createMutation = useCreateCustomer({ onSuccess });
  const partyType = useWatch({ control: form.control, name: 'partyType' });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        distributionChannelId: data.distributionChannelId,
        partyId: data.partyId,
        ...(data.paymentTermId ? { paymentTermId: data.paymentTermId } : {}),
        taxLiability: data.taxLiability,
      })}
    >
      <div className="space-y-4">
        <DistributionChannelSelector name="distributionChannelId" />
        <Select
          name="partyType"
          label="Customer Is A"
          options={customerPartyTypeOptions}
          clearable={false}
          onChange={() => form.resetField('partyId')}
        />
        {partyType === CustomerPartyTypeValues.COMPANY ? (
          <CompanySelector name="partyId" label="Company" />
        ) : (
          <PersonSelector name="partyId" label="Person" />
        )}
        <PaymentTermSelector name="paymentTermId" clearable />
        <Select name="taxLiability" label="Tax" options={customerTaxLiabilityOptions} clearable={false} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Customer
        </Button>
      </DialogActions>
    </Form>
  );
};

// The channel and the customer are fixed once added, so only the terms change here
export const EditCustomerDialog: React.FC<DialogProps & { customer: CustomerData }> = ({
  customer,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateCustomerFormData>({
    resolver: zodResolver(updateCustomerSchema),
    defaultValues: {
      ...(customer.paymentTermId ? { paymentTermId: customer.paymentTermId } : {}),
      taxLiability: customer.taxLiability,
    },
  });
  const updateMutation = useUpdateCustomer({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: customer.id,
        data: {
          ...(data.paymentTermId ? { paymentTermId: data.paymentTermId } : {}),
          taxLiability: data.taxLiability,
        },
      })}
    >
      <div className="space-y-4">
        <PaymentTermSelector name="paymentTermId" clearable />
        <Select name="taxLiability" label="Tax" options={customerTaxLiabilityOptions} clearable={false} />
      </div>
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

// Stops selling to a customer, with the reason whoever unblocks them will read
export const BlockCustomerDialog: React.FC<DialogProps & { customer: CustomerData }> = ({
  customer,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<BlockCustomerFormData>({
    resolver: zodResolver(blockCustomerSchema),
    defaultValues: { blockReason: '' },
  });
  const blockMutation = useSetCustomerBlocked({ onSuccess });

  return (
    <Form
      form={form}
      mutation={blockMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: customer.id, isBlocked: true, blockReason: data.blockReason })}
    >
      <TextArea name="blockReason" label="Reason" placeholder="e.g. Payments overdue since March" />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Blocking...">
          Block Customer
        </Button>
      </DialogActions>
    </Form>
  );
};
