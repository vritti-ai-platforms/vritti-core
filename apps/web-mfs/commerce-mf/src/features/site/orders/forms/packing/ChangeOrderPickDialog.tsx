import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useChangeOrderPick } from '@/hooks/site/orders';
import {
  type ChangeOrderPickFormData,
  changeOrderPickSchema,
  type OrderPick,
  type OrderPickLocation,
  orderPickTargets,
  PICK_OUTCOME_OPTIONS,
  toChangeOrderPickPayload,
} from '@/schemas/orders';

interface ChangeOrderPickDialogProps {
  orderId: string;
  // Every place the pick's item is stored
  locations: OrderPickLocation[];
  pick: OrderPick;
  onSuccess: () => void;
  onCancel: () => void;
}

// Moves one pick to other stock of the same item: another location or lot, or another unit of a serial-numbered item
export const ChangeOrderPickDialog: React.FC<ChangeOrderPickDialogProps> = ({
  orderId,
  locations,
  pick,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const form = useForm<ChangeOrderPickFormData>({
    resolver: zodResolver(changeOrderPickSchema),
    defaultValues: { target: '', outcome: 'AVAILABLE', note: '' },
  });
  const isDamaged = form.watch('outcome') === 'DAMAGED';
  const changeMutation = useChangeOrderPick({ onSuccess });

  const unit = pick.uomSymbol ? ` ${pick.uomSymbol}` : '';
  const options = orderPickTargets(locations, pick).map(({ value, location, serialNumber }) => ({
    value,
    label: [location.locationPath ?? location.locationName, serialNumber].filter(Boolean).join(' — '),
    description: [
      location.lotNumber ? `Lot ${location.lotNumber}` : null,
      location.expiryDate ? `expires ${fmt.date(location.expiryDate).primary}` : null,
      serialNumber ? null : `${fmt.number(location.availableQuantity).primary}${unit} free`,
    ]
      .filter(Boolean)
      .join(', '),
  }));

  return (
    <Form
      form={form}
      mutation={changeMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: orderId, allocationId: pick.allocationId, ...toChangeOrderPickPayload(data) })}
    >
      <Select
        name="target"
        label={pick.serialId ? 'Serial number' : 'Pick from'}
        placeholder={
          options.length === 0 ? 'No other stock of this item' : pick.serialId ? 'Select a unit' : 'Select a location'
        }
        options={options}
        disabled={options.length === 0}
      />
      <RadioGroup
        name="outcome"
        label={pick.serialNumber ? `Current unit (${pick.serialNumber})` : 'Current stock'}
        options={PICK_OUTCOME_OPTIONS}
        orientation="horizontal"
      />
      {isDamaged && <TextField name="note" label="Note" placeholder="What is wrong with it (optional)" />}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Changing..." disabled={options.length === 0}>
          Change
        </Button>
      </DialogActions>
    </Form>
  );
};
