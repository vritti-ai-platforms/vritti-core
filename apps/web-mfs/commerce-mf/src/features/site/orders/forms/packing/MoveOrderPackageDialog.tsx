import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ArrowRightLeft } from 'lucide-react';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useMoveOrderPackage } from '@/hooks/site/orders';
import { LocationRoleValues } from '@/schemas/locations';
import { type MoveOrderPackageFormData, moveOrderPackageSchema, type OrderPackage } from '@/schemas/orders';
import { LocationSelector } from '@/selectors/location';
import { packageTypeName } from '../../components/order-packing';

interface MoveOrderPackageDialogProps {
  orderId: string;
  // The packages that wait in a shipping area
  packages: OrderPackage[];
  onSuccess: () => void;
  onCancel: () => void;
}

// Moves one packed package, and the stock it holds, to another shipping area while it waits for its courier. The
// area it is in now cannot be the one it moves to
export const MoveOrderPackageDialog: React.FC<MoveOrderPackageDialogProps> = ({
  orderId,
  packages,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<MoveOrderPackageFormData>({
    resolver: zodResolver(moveOrderPackageSchema),
    defaultValues: { packageId: packages[0]?.id ?? '', shippingLocationId: '' },
  });
  const moveMutation = useMoveOrderPackage({ onSuccess });
  const [packageId, shippingLocationId] = form.watch(['packageId', 'shippingLocationId']);
  const chosen = packages.find((pkg) => pkg.id === packageId) ?? null;
  const alreadyThere = chosen !== null && shippingLocationId !== '' && shippingLocationId === chosen.shippingLocationId;

  const options = packages.map((pkg) => ({
    value: pkg.id,
    label: `Package ${pkg.sequence}, ${pkg.label}`,
    description: [packageTypeName(pkg), pkg.shippingLocationName ? `now in ${pkg.shippingLocationName}` : null]
      .filter(Boolean)
      .join(', '),
  }));

  return (
    <Form
      form={form}
      mutation={moveMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: orderId,
        packageId: data.packageId,
        shippingLocationId: data.shippingLocationId,
      })}
    >
      <RadioGroup name="packageId" label="Package" options={options} variant="card" />
      <LocationSelector
        name="shippingLocationId"
        label="To"
        placeholder="The shipping area it moves to"
        description="The package's stock moves here and stays held for the order until its courier takes it."
        roles={[LocationRoleValues.SHIPPING]}
        excludeIds={chosen?.shippingLocationId ? [chosen.shippingLocationId] : undefined}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button
          type="submit"
          loadingText="Moving..."
          startAdornment={<ArrowRightLeft className="size-4" />}
          disabled={alreadyThere}
          disabledTip={
            chosen?.shippingLocationName
              ? `The package is already in ${chosen.shippingLocationName}`
              : 'The package is already there'
          }
        >
          Move
        </Button>
      </DialogActions>
    </Form>
  );
};
