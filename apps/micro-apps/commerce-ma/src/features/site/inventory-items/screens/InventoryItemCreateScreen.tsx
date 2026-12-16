import { useNavigation } from '@react-navigation/native';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { StaticAlert } from '@vritti/quantum-ui-native/StaticAlert';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import { useForm } from 'react-hook-form';
import { useCreateInventoryItem } from '../../../../hooks/site/inventory-items';
import {
  type CreateInventoryItemFormValues,
  createInventoryItemSchema,
} from '../../../../schemas/inventory-items/inventory-item';
import { InventoryItemForm } from '../forms/InventoryItemForm';
import type { InventoryNavigation } from '../types';

export function InventoryItemCreate() {
  const navigation = useNavigation() as unknown as InventoryNavigation;
  const [createItem, { loading, error }] = useCreateInventoryItem();

  const form = useForm<CreateInventoryItemFormValues>({
    resolver: zodResolver(createInventoryItemSchema),
    defaultValues: {
      name: '',
      sku: '',
      type: 'RAW_MATERIAL',
      tracking: 'QUANTITY',
      pickStrategy: 'NONE',
      categoryId: '',
      uomId: '',
      taxClassId: '',
      description: '',
      commodityCode: '',
      hasMrp: false,
    },
  });

  const handleSubmit = async (values: CreateInventoryItemFormValues) => {
    // cache.modify prepends the created item into the feed — no refetch needed; go back to the list.
    // hasMrp is a form-only flag (MRP capture is deferred); the input type has no such field
    const { hasMrp: _hasMrp, ...input } = values;
    const result = await createItem({ variables: { input } });
    if (!result.error) navigation.goBack();
  };

  return (
    <ScreenContainer scrollable contentContainerStyle={{ padding: 16, gap: 16 }}>
      {error ? <StaticAlert variant="destructive" title="Create failed" description={error.message} /> : null}
      <InventoryItemForm
        form={form}
        isSubmitting={loading}
        onSubmit={(v) => handleSubmit(v as CreateInventoryItemFormValues)}
        mode="create"
      />
    </ScreenContainer>
  );
}
