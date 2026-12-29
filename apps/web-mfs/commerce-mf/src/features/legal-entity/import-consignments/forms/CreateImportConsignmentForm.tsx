import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateImportConsignment } from '@/hooks/legal-entity/import-consignments';
import {
  type CreatedImportConsignment,
  type CreateImportConsignmentFormData,
  createImportConsignmentSchema,
  IMPORT_DELIVERY_TERMS_OPTIONS,
  importConsignmentPayload,
} from '@/schemas/import-consignments';
import { ImportableInboundDeliverySelector } from '@/selectors/importable-inbound-delivery';
import { SiteSelector } from '@/selectors/site';

interface CreateImportConsignmentFormProps {
  onSuccess: (consignment: CreatedImportConsignment) => void;
  onCancel: () => void;
}

// How a consignment travels and what it was bought under; a plain fragment so <Form> wires each field by name
export function importConsignmentFields() {
  return (
    <>
      <Select
        name="deliveryTerms"
        label="Delivery Terms"
        placeholder="e.g. FOB"
        description="Says whether the price of the goods holds the freight and insurance"
        options={IMPORT_DELIVERY_TERMS_OPTIONS}
      />
      <TextField name="deliveryTermsPlace" label="Place of the Terms" placeholder="e.g. Hamburg" />
      <TextField name="transportDocumentNumber" label="Transport Document" placeholder="e.g. HLCUHAM2612345" />
      <DatePicker name="expectedArrivalDate" label="Expected Arrival" />
      <TextArea name="notes" label="Notes" rows={3} />
    </>
  );
}

// Puts the deliveries of one site that travel together on a new consignment
export const CreateImportConsignmentForm: React.FC<CreateImportConsignmentFormProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateImportConsignmentFormData>({
    resolver: zodResolver(createImportConsignmentSchema),
    defaultValues: { inboundDeliveryIds: [], deliveryTermsPlace: '', transportDocumentNumber: '', notes: '' },
  });
  const siteId = useWatch({ control: form.control, name: 'siteId' });
  const createMutation = useCreateImportConsignment({
    onSuccess: ({ data }) => {
      if (data) onSuccess(data);
    },
  });

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        siteId: data.siteId,
        inboundDeliveryIds: data.inboundDeliveryIds,
        ...importConsignmentPayload(data),
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Goods">
          <SiteSelector name="siteId" onChange={() => form.setValue('inboundDeliveryIds', [])} />
          <ImportableInboundDeliverySelector
            key={siteId}
            name="inboundDeliveryIds"
            placeholder={siteId ? 'Select inbound deliveries' : 'Pick the site first'}
            siteId={siteId}
            disabled={!siteId}
            multiple
            clearable
          />
        </FormSection>
        <FormSection title="Transport">{importConsignmentFields()}</FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Import
        </Button>
      </DialogActions>
    </Form>
  );
};
