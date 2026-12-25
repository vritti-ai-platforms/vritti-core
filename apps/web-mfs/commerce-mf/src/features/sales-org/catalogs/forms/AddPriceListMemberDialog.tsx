import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddPriceListMember } from '@/hooks/sales-org/catalogs';
import {
  type AddPriceListMemberFormData,
  addPriceListMemberSchema,
  PriceListMemberKindValues,
  priceListMemberKindOptions,
} from '@/schemas/catalogs';
import { CompanySelector } from '@/selectors/company';
import { PriceListSelector } from '@/selectors/price-list';
import { SiteSelector } from '@/selectors/site';

interface DialogProps {
  catalogId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Puts one customer or one delivering site in a price list of this catalog
export const AddPriceListMemberDialog: React.FC<DialogProps> = ({ catalogId, onSuccess, onCancel }) => {
  const form = useForm<AddPriceListMemberFormData>({
    resolver: zodResolver(addPriceListMemberSchema),
    defaultValues: { kind: PriceListMemberKindValues.CUSTOMER },
  });
  const addMutation = useAddPriceListMember({ onSuccess });
  const kind = useWatch({ control: form.control, name: 'kind' });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        catalogId,
        data: {
          priceListId: data.priceListId,
          ...(data.kind === PriceListMemberKindValues.CUSTOMER && data.partyId ? { partyId: data.partyId } : {}),
          ...(data.kind === PriceListMemberKindValues.SITE && data.siteId ? { siteId: data.siteId } : {}),
        },
      })}
    >
      <div className="space-y-4">
        <PriceListSelector name="priceListId" />
        <Select name="kind" label="Member" options={priceListMemberKindOptions} clearable={false} />
        {kind === PriceListMemberKindValues.CUSTOMER && <CompanySelector name="partyId" label="Customer" />}
        {kind === PriceListMemberKindValues.SITE && <SiteSelector name="siteId" />}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Add Member
        </Button>
      </DialogActions>
    </Form>
  );
};
