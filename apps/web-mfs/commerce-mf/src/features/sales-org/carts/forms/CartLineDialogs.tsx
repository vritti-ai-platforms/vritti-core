import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddCartLine, useUpdateCartLine } from '@/hooks/sales-org/carts';
import {
  type AddCartLineFormData,
  addCartLineSchema,
  type CartLineData,
  type CartLineQuantityFormData,
  cartLineQuantitySchema,
} from '@/schemas/carts';
import { OfferingSelector } from '@/selectors/offering';
import { OfferingVariantSelector } from '@/selectors/offering-variant';

interface DialogProps {
  cartId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddCartLineDialog: React.FC<DialogProps> = ({ cartId, onSuccess, onCancel }) => {
  const form = useForm<AddCartLineFormData>({
    resolver: zodResolver(addCartLineSchema),
    defaultValues: { quantity: 1 },
  });
  const offeringId = useWatch({ control: form.control, name: 'offeringId' });
  const addMutation = useAddCartLine({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ offeringVariantId, quantity }) => ({ cartId, offeringVariantId, quantity })}
    >
      <div className="space-y-4">
        <OfferingSelector name="offeringId" onOptionSelect={() => form.resetField('offeringVariantId')} />
        <OfferingVariantSelector
          key={offeringId}
          name="offeringVariantId"
          offeringId={offeringId}
          disabled={!offeringId}
        />
        <TextField name="quantity" label="Quantity" placeholder="e.g. 2" type="number" integer positive />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Item
        </Button>
      </DialogActions>
    </Form>
  );
};

export const CartLineQuantityDialog: React.FC<DialogProps & { line: CartLineData }> = ({
  cartId,
  line,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CartLineQuantityFormData>({
    resolver: zodResolver(cartLineQuantitySchema),
    defaultValues: { quantity: line.quantity },
  });
  const updateMutation = useUpdateCartLine({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={({ quantity }) => ({ cartId, offeringVariantId: line.offeringVariantId, quantity })}
    >
      <div className="space-y-4">
        <TextField name="quantity" label="Quantity" placeholder="e.g. 2" type="number" integer positive />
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
