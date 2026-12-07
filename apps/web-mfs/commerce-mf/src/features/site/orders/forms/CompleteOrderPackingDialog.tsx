import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useCompleteOrderPacking } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import {
  type CompleteOrderPackingFormData,
  completeOrderPackingSchema,
  type OrderData,
  type OrderPackage,
  type OrderPick,
  type OrderPickLine,
  orderPickLeft,
  PICK_OUTCOME_OPTIONS,
  toDamagedOrderPicks,
} from '@/schemas/orders';
import { LocationSelector } from '@/selectors/location';

interface CompleteOrderPackingDialogProps {
  order: OrderData;
  // The picks that will not go out: without packages the unverified ones, with packages those not wholly packed
  unverified: { line: OrderPickLine; pick: OrderPick }[];
  packaged: boolean;
  openPackages: OrderPackage[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Ends an order's packing. An order that is shipped names the shipping location it waits in for its courier. Picks
// left unverified, or the part of a pick no package holds, do not go out: each goes back to stock unless it is marked
// damaged, which writes it off. While a package is open packing cannot end
export const CompleteOrderPackingDialog: React.FC<CompleteOrderPackingDialogProps> = ({
  order,
  unverified,
  packaged,
  openPackages,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const shipped = order.shipmentStatus !== null;
  const form = useForm<CompleteOrderPackingFormData>({
    resolver: zodResolver(completeOrderPackingSchema),
    defaultValues: {
      shipped,
      shippingLocationId: '',
      picks: unverified.map(({ pick }) => ({ allocationId: pick.allocationId, outcome: 'AVAILABLE', note: '' })),
    },
  });
  const pickFields = useFieldArray({ control: form.control, name: 'picks' });
  const picks = new Map(unverified.map((entry) => [entry.pick.allocationId, entry]));
  const completeMutation = useCompleteOrderPacking({ onSuccess });
  const outcomes = form.watch('picks');
  // Packing cannot end while a package is open: it would leave without its weight and size
  const blocked = openPackages.length > 0;
  const openNames = openPackages.map((pkg) => `Package ${pkg.sequence}`);
  const lastName = openNames[openNames.length - 1];
  const blockedText = `Seal or delete ${openNames.length > 1 ? `${openNames.slice(0, -1).join(', ')} and ${lastName}` : lastName} first.`;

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
        {blocked && <Alert variant="warning" title="Package Open" description={blockedText} />}
        {shipped && (
          <LocationSelector
            name="shippingLocationId"
            label="Shipping location"
            placeholder="Where the packed order waits"
            description="The packed stock moves here and stays held for the order until its courier takes it."
            roles={[LocationRoleValues.SHIPPING]}
          />
        )}
        {pickFields.fields.map((field, index) => {
          const entry = picks.get(field.allocationId);
          if (!entry) return null;
          const { line, pick } = entry;
          // With packages, only the part of a pick no package holds stays behind; without, the whole unverified pick
          const left = packaged ? orderPickLeft(pick) : pick.quantity;
          return (
            <div key={field.id} className="space-y-3 rounded-md border p-3">
              <div>
                <p className="font-medium text-sm">{pick.name}</p>
                <p className="text-muted-foreground text-xs">
                  {[
                    line.name === pick.name ? null : line.name,
                    `${fmt.number(left).primary}${pick.uomSymbol ? ` ${pick.uomSymbol}` : ''}${packaged ? ' not packed' : ''}`,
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
          );
        })}
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Completing..." disabled={blocked} disabledTip={blockedText}>
          Complete Packing
        </Button>
      </DialogActions>
    </Form>
  );
};
