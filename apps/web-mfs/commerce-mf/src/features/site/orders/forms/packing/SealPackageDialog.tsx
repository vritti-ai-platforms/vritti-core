import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Lock, Package } from 'lucide-react';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSealOrderPackage } from '@/hooks/site/orders';
import {
  type OrderPackage,
  type SealOrderPackageFormData,
  sealOrderPackageSchema,
  toSealOrderPackagePayload,
  volumetricWeightGrams,
} from '@/schemas/orders';
import { amountText, kgText, materialSummary, packageItemLines, packageUnits } from '../../components/order-packing';

interface SealPackageDialogProps {
  orderId: string;
  pkg: OrderPackage;
  onSuccess: () => void;
  onCancel: () => void;
  notPacked?: number;
}

// Seals a package at its weight in kg and its size in cm: a typed package starts at its type's size and needs all
// three, an item in its own packaging gives all three or none. Shows the volumetric weight and the charged weight
export const SealPackageDialog: React.FC<SealPackageDialogProps> = ({
  orderId,
  pkg,
  onSuccess,
  onCancel,
  notPacked = 0,
}) => {
  const fmt = useFormatters();
  const form = useForm<SealOrderPackageFormData>({
    resolver: zodResolver(sealOrderPackageSchema),
    defaultValues: {
      typed: pkg.packagingTypeId !== null,
      length: pkg.length,
      width: pkg.width,
      height: pkg.height,
      ...(pkg.weightGrams !== null && { weightKg: new Decimal(pkg.weightGrams).div(1000).toNumber() }),
    },
  });
  const sealMutation = useSealOrderPackage({ onSuccess });

  const [length, width, height, weightKg] = form.watch(['length', 'width', 'height', 'weightKg']);
  const volumetric = volumetricWeightGrams(length, width, height);
  const weightGrams = weightKg > 0 ? new Decimal(weightKg).times(1000).round().toNumber() : 0;
  const lines = packageItemLines(pkg);

  return (
    <Form
      form={form}
      mutation={sealMutation}
      onCancel={onCancel}
      fieldMapping={{ weightGrams: 'weightKg' }}
      transformSubmit={(data) => ({ id: orderId, packageId: pkg.id, ...toSealOrderPackagePayload(data) })}
    >
      <div className="rounded-lg border">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <Typography variant="body2" className="font-medium">
            In this package
          </Typography>
          <Typography variant="caption" intent="muted" className="tabular-nums">
            {fmt.number(packageUnits(pkg)).primary} in {pluralize('line', lines.length, true)}
          </Typography>
        </div>
        <div className="flex flex-col gap-1 px-3 py-2">
          {lines.map((line) => (
            <div key={line.name} className="flex gap-2">
              <Typography variant="body2" intent="muted" className="shrink-0 tabular-nums">
                {amountText(fmt, line.quantity, line.uomSymbol)} ×
              </Typography>
              <Typography variant="body2">{line.name}</Typography>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1 border-t px-3 py-2">
          <Package className="size-3 shrink-0 text-muted-foreground" />
          <Typography variant="caption" intent="muted">
            {materialSummary(fmt, pkg.materials)}
          </Typography>
        </div>
      </div>
      {notPacked > 0 && (
        <Typography variant="caption" intent="muted" className="tabular-nums">
          {fmt.number(notPacked).primary} still not packed in this order
        </Typography>
      )}
      <div className="grid grid-cols-3 gap-3">
        <TextField name="length" label="Length" type="number" positive step="0.001" endAdornment="cm" />
        <TextField name="width" label="Width" type="number" positive step="0.001" endAdornment="cm" />
        <TextField name="height" label="Height" type="number" positive step="0.001" endAdornment="cm" />
      </div>
      <TextField
        name="weightKg"
        label="Weight"
        type="number"
        positive
        step="0.001"
        endAdornment="kg"
        placeholder="Weigh the packed package"
        autoFocus
        description={
          volumetric === null
            ? 'Enter the size to see the volumetric weight.'
            : `Volumetric ${kgText(fmt, volumetric)}. Charged at ${kgText(fmt, Math.max(weightGrams, volumetric))}, the larger of the two.`
        }
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Sealing..." startAdornment={<Lock className="size-4" />}>
          Seal Package {pkg.sequence}
        </Button>
      </DialogActions>
    </Form>
  );
};
