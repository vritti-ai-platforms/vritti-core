import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { figureField, sizeFigureFields } from '@/components/storage/figureFields';
import { useUpdateInventoryItem } from '@/hooks/organization/inventory-items';
import type { InventoryItemDetailData } from '@/schemas/inventory-items';
import { type ItemFiguresFormData, itemFiguresFormData, itemFiguresSchema } from '@/schemas/measures';

interface EditStorageFiguresFormProps {
  item: InventoryItemDetailData;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditStorageFiguresForm: React.FC<EditStorageFiguresFormProps> = ({ item, onSuccess, onCancel }) => {
  const form = useForm<ItemFiguresFormData>({
    resolver: zodResolver(itemFiguresSchema),
    defaultValues: itemFiguresFormData(item.figures),
  });

  const updateMutation = useUpdateInventoryItem({ onSuccess });

  return (
    <Form form={form} mutation={updateMutation} onCancel={onCancel} transformSubmit={(data) => ({ id: item.id, data })}>
      {figureField('weight', `Weight per ${item.uomSymbol}`, { placeholder: 'Not set' })}
      {figureField('netWeight', 'Net Weight', { placeholder: 'Not set' })}
      {figureField('volume', `Volume per ${item.uomSymbol}`, { placeholder: 'Not set' })}
      {sizeFigureFields({ placeholder: 'Not set' })}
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
