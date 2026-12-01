import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCompleteOrderPacking } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import {
  type CompleteOrderPackingFormData,
  completeOrderPackingSchema,
  type OrderData,
  type OrderPick,
  type OrderPickLine,
  PICK_OUTCOME_OPTIONS,
  toDamagedOrderPicks,
} from '@/schemas/orders';
import { LocationSelector } from '@/selectors/location';

interface CompleteOrderPackingDialogProps {
  order: OrderData;
  // The picks that will not go out: still on the shelf and not verified
  unverified: { line: OrderPickLine; pick: OrderPick }[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Ends an order's packing. An order that is shipped names the shipping location it waits in for its courier. Picks
// left unverified do not go out: each goes back to stock unless it is marked damaged, which writes it off
export const CompleteOrderPackingDialog: React.FC<CompleteOrderPackingDialogProps> = ({
  order,
  unverified,
  onSuccess,
  onCancel,
}) => {
  const shipped = order.shipmentStatus !== null;
  const form = useForm<CompleteOrderPackingFormData>({
    resolver: zodResolver(completeOrderPackingSchema),
    defaultValues: {
      shipped,
      shippingLocationId: '',
      picks: unverified.map(({ pick }) => ({ allocationId: pick.allocationId, outcome: 'AVAILABLE', note: '' })),
    },
  });
  const completeMutation = useCompleteOrderPacking({ onSuccess });
  const outcomes = form.watch('picks');

  return (
    <Form
      form={form}
      mutation={completeMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: order.id,
        shipped,
        damagedPicks: toDamagedOrderPicks(data),
        ...(shipped && { shippingLocationId: data.shippingLocationId }),
      })}
    >
      <div className="space-y-4">
        {shipped && (
          <LocationSelector
            name="shippingLocationId"
            label="Shipping location"
            placeholder="Where the packed order waits"
            description="The packed stock moves here and stays held for the order until its courier takes it."
            roles={[LocationRoleValues.SHIPPING]}
          />
        )}
        {unverified.map(({ line, pick }, index) => (
          <div key={pick.allocationId} className="space-y-3 rounded-md border p-3">
            <div>
              <p className="font-medium text-sm">{pick.name}</p>
              <p className="text-muted-foreground text-xs">
                {[
                  line.name === pick.name ? null : line.name,
                  `${pick.quantity}${pick.uomSymbol ? ` ${pick.uomSymbol}` : ''}`,
                  pick.locationPath ?? pick.locationName,
                  pick.lotNumber ? `Lot ${pick.lotNumber}` : null,
                  pick.serialNumber ? `Serial ${pick.serialNumber}` : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <Select name={`picks.${index}.outcome`} label="What to do with it" options={PICK_OUTCOME_OPTIONS} />
            {outcomes[index]?.outcome === 'DAMAGED' && (
              <TextField name={`picks.${index}.note`} label="Note" placeholder="What is wrong with it (optional)" />
            )}
          </div>
        ))}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Completing...">
          Complete Packing
        </Button>
      </DialogActions>
    </Form>
  );
};
