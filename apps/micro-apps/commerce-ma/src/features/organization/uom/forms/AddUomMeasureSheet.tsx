import { BottomSheet, type BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { Button } from '@vritti/quantum-ui-native/Button';
import { Form } from '@vritti/quantum-ui-native/Form';
import { StaticAlert } from '@vritti/quantum-ui-native/StaticAlert';
import { Text } from '@vritti/quantum-ui-native/Text';
import { TextField } from '@vritti/quantum-ui-native/TextField';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import { forwardRef, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useCreateUomMeasure } from '../../../../hooks/organization/uom-measures';
import { type CreateUomMeasureFormValues, createUomMeasureSchema } from '../../../../schemas/uom-measures/uom-measure';
import { DECIMALS_FIELD, SYMBOL_FIELDS } from './OwnUomFields';

const EMPTY: Partial<CreateUomMeasureFormValues> = { name: '', unitName: '', symbol: '', unCode: '', decimals: 0 };

// Adds a measure of the organization's own, with the unit its others are sized in
export const AddUomMeasureSheet = forwardRef<BottomSheetRef>((_props, ref) => {
  const [createMeasure, { loading, error, reset }] = useCreateUomMeasure();

  const form = useForm<CreateUomMeasureFormValues>({
    resolver: zodResolver(createUomMeasureSchema),
    defaultValues: EMPTY,
  });

  // Starts over on every opening, so what was typed and not saved is gone
  const seedForm = useCallback(() => {
    form.reset(EMPTY);
    reset();
  }, [form, reset]);

  const handleSubmit = async ({ name, unitName, symbol, unCode, decimals }: CreateUomMeasureFormValues) => {
    const result = await createMeasure({
      variables: { input: { name, mainUnit: { name: unitName, symbol, decimals, ...(unCode && { unCode }) } } },
    });
    if (!result.error && ref && typeof ref !== 'function') ref.current?.dismiss();
  };

  return (
    <BottomSheet ref={ref} variant="inline" title="Add measure" detents={['auto']} onPresent={seedForm}>
      <Form form={form}>
        <View className="gap-4 px-4 pb-4">
          {error ? (
            <StaticAlert variant="destructive" title="Couldn't add measure" description={error.message} />
          ) : null}
          <TextField name="name" label="Name" placeholder="e.g. Hardness" autoCapitalize="words" />
          <TextField
            name="unitName"
            label="Main unit"
            placeholder="e.g. Shore"
            autoCapitalize="words"
            description="Other units of this measure are sized in it."
          />
          {SYMBOL_FIELDS}
          {DECIMALS_FIELD}
          <Button isLoading={loading} onPress={() => form.handleSubmit(handleSubmit)()}>
            <Text>Add measure</Text>
          </Button>
        </View>
      </Form>
    </BottomSheet>
  );
});

AddUomMeasureSheet.displayName = 'AddUomMeasureSheet';
