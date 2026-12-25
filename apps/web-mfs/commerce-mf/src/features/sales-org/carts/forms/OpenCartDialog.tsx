import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useOpenCart } from '@/hooks/sales-org/carts';
import { type OpenCartFormData, openCartSchema } from '@/schemas/carts';
import { DistributionChannelSelector } from '@/selectors/distribution-channel';
import { PersonSelector } from '@/selectors/person';

interface OpenCartDialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const OpenCartDialog: React.FC<OpenCartDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<OpenCartFormData>({ resolver: zodResolver(openCartSchema) });
  const openMutation = useOpenCart({ onSuccess });

  return (
    <Form form={form} mutation={openMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <DistributionChannelSelector name="distributionChannelId" />
        <PersonSelector name="partyId" label="Customer" />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Opening...">
          Open Cart
        </Button>
      </DialogActions>
    </Form>
  );
};
