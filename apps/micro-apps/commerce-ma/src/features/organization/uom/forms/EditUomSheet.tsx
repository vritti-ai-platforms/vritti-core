import { BottomSheet, type BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { Button } from '@vritti/quantum-ui-native/Button';
import { Form } from '@vritti/quantum-ui-native/Form';
import { StaticAlert } from '@vritti/quantum-ui-native/StaticAlert';
import { Text } from '@vritti/quantum-ui-native/Text';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import { forwardRef } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useUpdateUom } from '../../../../hooks/organization/uom';
import {
  buildOwnUomSchema,
  type OwnUomFormValues,
  type StandardUomFormValues,
  standardUomSchema,
} from '../../../../schemas/uom/uom';
import type { Uom } from '../../../../types/uom';
import { DECIMALS_FIELD, OWN_UOM_NAME_FIELDS, sizeFields } from './OwnUomFields';

interface EditUomSheetProps {
  // The unit being edited; null until one is picked
  unit: Uom | null;
}

// Edits a unit: only the decimals of a standard one, and the size of an own one only while nothing uses it
export const EditUomSheet = forwardRef<BottomSheetRef, EditUomSheetProps>(({ unit }, ref) => {
  const close = () => {
    if (ref && typeof ref !== 'function') ref.current?.dismiss();
  };

  return (
    <BottomSheet ref={ref} variant="inline" title={unit ? `Edit ${unit.name}` : 'Edit unit'} detents={['auto']}>
      {unit !== null && unit.id !== null ? (
        unit.isStandard ? (
          <StandardUomForm key={unit.id} id={unit.id} unit={unit} onSaved={close} />
        ) : (
          <OwnUomForm key={unit.id} id={unit.id} unit={unit} onSaved={close} />
        )
      ) : null}
    </BottomSheet>
  );
});

EditUomSheet.displayName = 'EditUomSheet';

interface EditUomFormProps {
  id: string;
  unit: Uom;
  onSaved: () => void;
}

function StandardUomForm({ id, unit, onSaved }: EditUomFormProps) {
  const [updateUom, { loading, error }] = useUpdateUom();
  const form = useForm<StandardUomFormValues>({
    resolver: zodResolver(standardUomSchema),
    defaultValues: { decimals: unit.decimals },
  });

  const handleSubmit = async (input: StandardUomFormValues) => {
    const result = await updateUom({ variables: { id, input } });
    if (!result.error) onSaved();
  };

  return (
    <Form form={form}>
      <View className="gap-4 px-4 pb-4">
        {error ? <StaticAlert variant="destructive" title="Couldn't update unit" description={error.message} /> : null}
        {DECIMALS_FIELD}
        <Button isLoading={loading} onPress={() => form.handleSubmit(handleSubmit)()}>
          <Text>Save changes</Text>
        </Button>
      </View>
    </Form>
  );
}

function OwnUomForm({ id, unit, onSaved }: EditUomFormProps) {
  const isSized = unit.baseSymbol !== null;
  const [updateUom, { loading, error }] = useUpdateUom();
  const form = useForm<OwnUomFormValues>({
    resolver: zodResolver(buildOwnUomSchema({ isSized })),
    defaultValues: {
      name: unit.name,
      symbol: unit.symbol,
      unCode: unit.unCode ?? '',
      uomQty: unit.uomQty,
      baseUomQty: unit.baseUomQty,
      decimals: unit.decimals,
    },
  });

  const handleSubmit = async ({ name, symbol, unCode, uomQty, baseUomQty, decimals }: OwnUomFormValues) => {
    const input = {
      name,
      symbol,
      unCode: unCode ? unCode : null,
      decimals,
      ...(isSized && !unit.isUsed && { uomQty, baseUomQty }),
    };
    const result = await updateUom({ variables: { id, input } });
    if (!result.error) onSaved();
  };

  return (
    <Form form={form}>
      <View className="gap-4 px-4 pb-4">
        {error ? <StaticAlert variant="destructive" title="Couldn't update unit" description={error.message} /> : null}
        {OWN_UOM_NAME_FIELDS}
        {unit.baseSymbol !== null && !unit.isUsed ? sizeFields(unit.baseSymbol) : null}
        {isSized && unit.isUsed ? (
          <Text className="text-xs text-muted-foreground">It is in use, so its size can't change</Text>
        ) : null}
        {DECIMALS_FIELD}
        <Button isLoading={loading} onPress={() => form.handleSubmit(handleSubmit)()}>
          <Text>Save changes</Text>
        </Button>
      </View>
    </Form>
  );
}
