import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useUpdateInventoryItem } from '@/hooks/organization/inventory-items';
import {
  type InventoryItemData,
  InventoryTrackingValues,
  inventoryItemTypeOptions,
  pickStrategyOptions,
  type UpdateOrgInventoryItemFormData,
  updateOrgInventoryItemSchema,
} from '@/schemas/inventory-items';
import { CategorySelector } from '@/selectors/category';
import { TaxClassSelector } from '@/selectors/tax-class';
import { UomSelector } from '@/selectors/uom';

interface EditInventoryItemFormProps {
  item: InventoryItemData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditInventoryItemForm: React.FC<EditInventoryItemFormProps> = ({ item, onSuccess, onCancel }) => {
  const form = useForm<UpdateOrgInventoryItemFormData>({
    resolver: zodResolver(updateOrgInventoryItemSchema),
    defaultValues: {
      name: item.name,
      sku: item.sku,
      type: item.type,
      pickStrategy: item.pickStrategy,
      categoryId: item.categoryId,
      description: item.description ?? '',
      uomId: item.uomId,
      displayUomId: item.displayUomId,
      cascadeUnits: item.cascadeUnits,
      hsnCode: item.hsnCode ?? '',
      taxClassId: item.taxClassId,
    },
  });

  const updateMutation = useUpdateInventoryItem({ onSuccess });
  const [uomId, displayUomId] = useWatch({ control: form.control, name: ['uomId', 'displayUomId'] });
  // The item's saved units read a sample only while its primary unit stays the one they are in
  // Quantities read in one unit while the display unit is the unit of measure, so there is nothing to break down
  const isSingleUnit = displayUomId === uomId;

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={({ displayUomId, ...data }) => ({
        id: item.id,
        data: displayUomId === item.displayUomId ? data : { ...data, displayUomId },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Basic Info" contentClassName="block">
          <div className="grid grid-cols-2 gap-4">
            <TextField name="name" label="Name" placeholder="e.g. Basmati Rice" />
            <TextField name="sku" label="SKU" placeholder="e.g. raw-rice-bas" />
            <Select name="type" label="Type" placeholder="Select type" options={inventoryItemTypeOptions} />
            <CategorySelector
              name="categoryId"
              fieldKeys={{
                valueKey: 'id',
                labelKey: 'name',
                descriptionKey: 'path',
              }}
            />
          </div>
        </FormSection>

        <FormSection title="Units" contentClassName="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <UomSelector
              name="uomId"
              label="Unit of Measure"
              placeholder="Select unit"
              description="Smallest unit stock is kept in"
            />
            <UomSelector
              name="displayUomId"
              label="Display Unit"
              placeholder="Select unit"
              params={{ inventoryItemId: item.id }}
              description="Unit used to display quantities"
            />
          </div>
          <Switch
            name="cascadeUnits"
            label="Break Down Through Every Pack"
            disabled={isSingleUnit}
            disabledTip="Quantities read in one unit while the display unit is the unit of measure."
            description="Read quantities through every pack, not just whole display units and the rest in the unit of measure"
          />
        </FormSection>

        {item.tracking !== InventoryTrackingValues.QUANTITY && (
          <FormSection title="Tracking" contentClassName="block">
            <RadioGroup name="pickStrategy" label="Pick Strategy" options={pickStrategyOptions} />
          </FormSection>
        )}

        <FormSection title="Compliance" contentClassName="block">
          <div className="grid grid-cols-2 gap-4">
            <TextField name="hsnCode" label="HSN Code" placeholder="e.g. 1006" />
            <TaxClassSelector name="taxClassId" />
          </div>
        </FormSection>

        <FormSection title="Notes" contentClassName="block">
          <TextArea name="description" label="Description" placeholder="Optional description" />
        </FormSection>
      </div>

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
