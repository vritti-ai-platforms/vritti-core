import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { figureField, sizeFigureFields } from '@/components/storage/figureFields';
import { useUpdateInventoryItemUomConversion } from '@/hooks/organization/inventory-items';
import { UomSizeKindValues } from '@/schemas/batch-size';
import {
  buildUpdateInventoryItemUomConversionSchema,
  conversionPayload,
  type InventoryItemUomConversionData,
  type UpdateInventoryItemUomConversionFormData,
} from '@/schemas/inventory-item-uom-conversions';
import type { InventoryTracking } from '@/schemas/inventory-items';
import { packFiguresFormData } from '@/schemas/measures';
import { sizeKindFields } from './sizeKindFields';

interface EditUomConversionFormProps {
  inventoryItemId: string;
  conversion: InventoryItemUomConversionData;
  itemUomSymbol: string;
  // How many decimals the item's primary unit takes, so how finely a unit may hold a fraction of it
  itemUomDecimals: number;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditUomConversionForm: React.FC<EditUomConversionFormProps> = ({
  inventoryItemId,
  conversion,
  itemUomSymbol,
  itemUomDecimals,
  tracking,
  onSuccess,
  onCancel,
}) => {
  const uomSymbol = conversion.uomSymbol;
  const form = useForm<UpdateInventoryItemUomConversionFormData>({
    resolver: zodResolver(buildUpdateInventoryItemUomConversionSchema(itemUomDecimals)),
    defaultValues: {
      primaryUomQty: conversion.primaryUomQty,
      uomQty: conversion.uomQty,
      sizeKind: conversion.sizeKind,
      tolerancePercent: conversion.tolerancePercent,
      ...packFiguresFormData(conversion.figures),
    },
  });

  const primaryUomQty = useWatch({ control: form.control, name: 'primaryUomQty' });
  const uomQty = useWatch({ control: form.control, name: 'uomQty' });
  const sizeKind = useWatch({ control: form.control, name: 'sizeKind' });

  const updateMutation = useUpdateInventoryItemUomConversion(inventoryItemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ conversionId: conversion.id, ...conversionPayload(data) })}
    >
      <FormSection title="Conversion" contentClassName="block">
        <div className="flex flex-col gap-3">
          {sizeKindFields(sizeKind, tracking)}
          <div className="grid grid-cols-2 gap-3">
            <TextField name="uomQty" label={`Count of ${uomSymbol}`} type="number" integer positive />
            <TextField name="primaryUomQty" label={`Count of ${itemUomSymbol}`} type="number" integer positive />
          </div>
          <p className="text-sm text-muted-foreground">
            {sizeKind !== UomSizeKindValues.FIXED && 'Usually '}
            {uomQty} {uomSymbol} = {primaryUomQty} {itemUomSymbol}
          </p>
        </div>
      </FormSection>

      <FormSection
        title={`Per ${uomSymbol}`}
        description={`Blank weight and volume are worked out from the ${itemUomSymbol} figures; blank dimensions skip the fit check.`}
        contentClassName="block"
      >
        <div className="flex flex-col gap-3">
          {figureField('weight', 'Weight', { placeholder: 'Worked out' })}
          {figureField('volume', 'Volume', { placeholder: 'Worked out' })}
          {sizeFigureFields({ placeholder: 'None' })}
        </div>
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
