import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useCompleteOutboundDeliveryPacking } from '@/hooks/site/outbound-deliveries';
import { LocationRoleValues } from '@/schemas/locations';
import {
  type CompleteOutboundDeliveryPackingFormData,
  completeOutboundDeliveryPackingSchema,
  type OutboundDeliveryData,
  type OutboundDeliveryPackage,
  type OutboundDeliveryPick,
  type OutboundDeliveryPickLine,
  outboundDeliveryPickLeft,
  PICK_OUTCOME_OPTIONS,
  SHIPPING_AREA_MODE_OPTIONS,
  toDamagedOutboundDeliveryPicks,
} from '@/schemas/outbound-deliveries';
import { LocationSelector } from '@/selectors/location';
import { packageTypeName } from '../../components/outbound-delivery-packing';

interface CompleteOrderPackingDialogProps {
  delivery: OutboundDeliveryData;
  // The picks that will not go out: without packages the unverified ones, with packages those not wholly packed
  unverified: { line: OutboundDeliveryPickLine; pick: OutboundDeliveryPick }[];
  packaged: boolean;
  openPackages: OutboundDeliveryPackage[];
  // Every package of the delivery; with two or more, each can wait in its own shipping area
  packages?: OutboundDeliveryPackage[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Ends an delivery's packing. An delivery that is shipped names the shipping location it waits in for its courier. Picks
// left unverified, or the part of a pick no package holds, do not go out: each goes back to stock unless it is marked
// damaged, which writes it off. While a package is open packing cannot end
export const CompleteOutboundDeliveryPackingDialog: React.FC<CompleteOrderPackingDialogProps> = ({
  delivery,
  unverified,
  packaged,
  openPackages,
  packages = [],
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const shipped = delivery.shipmentStatus !== null;
  // Only an delivery with two or more packages chooses between one area and one per package
  const splittable = shipped && packages.length > 1;
  const form = useForm<CompleteOutboundDeliveryPackingFormData>({
    resolver: zodResolver(completeOutboundDeliveryPackingSchema),
    defaultValues: {
      shipped,
      areaMode: 'ONE',
      shippingLocationId: '',
      packageLocations: packages.map((pkg) => ({ packageId: pkg.id, shippingLocationId: '' })),
      picks: unverified.map(({ pick }) => ({ allocationId: pick.allocationId, outcome: 'AVAILABLE', note: '' })),
    },
  });
  const pickFields = useFieldArray({ control: form.control, name: 'picks' });
  const packageLocationFields = useFieldArray({ control: form.control, name: 'packageLocations' });
  const packagesById = new Map(packages.map((pkg) => [pkg.id, pkg]));
  const areaMode = form.watch('areaMode');
  const eachArea = splittable && areaMode === 'EACH';
  const picks = new Map(unverified.map((entry) => [entry.pick.allocationId, entry]));
  const completeMutation = useCompleteOutboundDeliveryPacking({ onSuccess });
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
      // "Every package needs an area" names the whole list; it shows under the choice of one area or one per package
      fieldMapping={{ packageLocations: 'areaMode' }}
      transformSubmit={(data) => ({
        id: delivery.id,
        shipped,
        damagedPicks: toDamagedOutboundDeliveryPicks(data),
        ...(shipped &&
          (eachArea ? { packageLocations: data.packageLocations } : { shippingLocationId: data.shippingLocationId })),
      })}
    >
      <div className="space-y-4">
        {blocked && <Alert variant="warning" title="Package Open" description={blockedText} />}
        {splittable && <RadioGroup name="areaMode" label="Shipping area" options={SHIPPING_AREA_MODE_OPTIONS} />}
        {shipped && !eachArea && (
          <LocationSelector
            name="shippingLocationId"
            label="Shipping location"
            placeholder="Where the packed delivery waits"
            description="The packed stock moves here and stays held for the outbound delivery until its courier takes it."
            roles={[LocationRoleValues.SHIPPING]}
            // The single area chosen so far is where each package starts when each gets its own
            onOptionSelect={(option) => {
              if (!splittable || !option) return;
              packageLocationFields.fields.forEach((_, index) => {
                form.setValue(`packageLocations.${index}.shippingLocationId`, String(option.value), {
                  shouldDirty: true,
                });
              });
            }}
          />
        )}
        {eachArea &&
          packageLocationFields.fields.map((field, index) => {
            const pkg = packagesById.get(field.packageId);
            if (!pkg) return null;
            return (
              <div key={field.id} className="space-y-3 rounded-md border p-3">
                <div>
                  <p className="font-medium text-sm">
                    Package {pkg.sequence}, {pkg.label}
                  </p>
                  <p className="text-muted-foreground text-xs">{packageTypeName(pkg)}</p>
                </div>
                <LocationSelector
                  name={`packageLocations.${index}.shippingLocationId`}
                  label="Shipping location"
                  placeholder="Where this package waits"
                  roles={[LocationRoleValues.SHIPPING]}
                />
              </div>
            );
          })}
        {pickFields.fields.map((field, index) => {
          const entry = picks.get(field.allocationId);
          if (!entry) return null;
          const { line, pick } = entry;
          // With packages, only the part of a pick no package holds stays behind; without, the whole unverified pick
          const left = packaged ? outboundDeliveryPickLeft(pick) : pick.quantity;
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
