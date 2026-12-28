import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { figureField, sizeFigureFields } from '@/components/storage/figureFields';
import { useCreateInventoryItemUomConversion } from '@/hooks/organization/inventory-items';
import { UomSizeKindValues } from '@/schemas/batch-size';
import {
  buildCreateInventoryItemUomConversionSchema,
  type CreateInventoryItemUomConversionFormData,
  conversionPayload,
} from '@/schemas/inventory-item-uom-conversions';
import type { InventoryTracking } from '@/schemas/inventory-items';
import { EMPTY_PACK_FIGURES } from '@/schemas/measures';
import { UomKindValues } from '@/schemas/uom';
import { type UomOption, UomSelector } from '@/selectors/uom';
import { sizeKindFields } from './sizeKindFields';

interface AddUomConversionFormProps {
  inventoryItemId: string;
  itemUomId: string;
  itemUomSymbol: string;
  // How many decimals the item's primary unit takes, so how finely a unit may hold a fraction of it
  itemUomDecimals: number;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddUomConversionForm: React.FC<AddUomConversionFormProps> = ({
  inventoryItemId,
  itemUomId,
  itemUomSymbol,
  itemUomDecimals,
  tracking,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<CreateInventoryItemUomConversionFormData>({
    resolver: zodResolver(buildCreateInventoryItemUomConversionSchema(itemUomDecimals)),
    defaultValues: {
      primaryUomQty: 1,
      uomQty: 1,
      sizeKind: UomSizeKindValues.FIXED,
      tolerancePercent: null,
      ...EMPTY_PACK_FIGURES,
    },
  });

  const primaryUomQty = useWatch({ control: form.control, name: 'primaryUomQty' });
  const uomQty = useWatch({ control: form.control, name: 'uomQty' });
  const sizeKind = useWatch({ control: form.control, name: 'sizeKind' });
  const uomId = useWatch({ control: form.control, name: 'uomId' });

  const unitPicker = useContextState<UomOption>({});
  const selectedUomSymbol = unitPicker.selectedOption?.additionals.symbol;

  const createMutation = useCreateInventoryItemUomConversion(inventoryItemId, { onSuccess });

  const showPreview = !!uomId && !!selectedUomSymbol;

  return (
    <Form form={form} mutation={createMutation} onCancel={onCancel} transformSubmit={conversionPayload}>
      <UomSelector
        name="uomId"
        label="UOM"
        placeholder="Select unit of measure"
        kind={UomKindValues.BASE}
        excludeId={itemUomId}
        context={unitPicker}
      />
      {sizeKindFields(sizeKind, tracking)}
      <div className="flex flex-col gap-1">
        <div className="grid grid-cols-2 gap-3">
          <TextField
            name="uomQty"
            label={`Count of ${selectedUomSymbol ?? 'alt UOM'}`}
            type="number"
            integer
            positive
            disabled={!uomId}
          />
          <TextField
            name="primaryUomQty"
            label={`Count of ${itemUomSymbol}`}
            type="number"
            integer
            positive
            disabled={!uomId}
          />
        </div>
        {showPreview && (
          <p className="text-sm text-muted-foreground">
            {sizeKind !== UomSizeKindValues.FIXED && 'Usually '}
            {uomQty} {selectedUomSymbol} = {primaryUomQty} {itemUomSymbol}
          </p>
        )}
      </div>
      <FormSection
        title={`Per ${selectedUomSymbol ?? 'pack'}`}
        description={`Blank weight and volume are worked out from the ${itemUomSymbol} figures; blank dimensions skip the fit check.`}
        contentClassName="block"
      >
        <div className="flex flex-col gap-3">
          {figureField('weight', 'Weight', { placeholder: 'Worked out', disabled: !uomId })}
          {figureField('volume', 'Volume', { placeholder: 'Worked out', disabled: !uomId })}
          {sizeFigureFields({ placeholder: 'None', disabled: !uomId })}
        </div>
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Conversion
        </Button>
      </DialogActions>
    </Form>
  );
};
