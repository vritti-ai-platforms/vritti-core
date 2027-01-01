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
import { useUpdateUomMeasure } from '../../../../hooks/organization/uom-measures';
import { type UomMeasureFormValues, uomMeasureSchema } from '../../../../schemas/uom-measures/uom-measure';
import type { UomMeasure } from '../../../../types/uom-measures';

interface RenameUomMeasureSheetProps {
  measure: UomMeasure & { id: string };
}

// Renames a measure of the organization's own
export const RenameUomMeasureSheet = forwardRef<BottomSheetRef, RenameUomMeasureSheetProps>(({ measure }, ref) => {
  const [updateMeasure, { loading, error, reset }] = useUpdateUomMeasure();

  const form = useForm<UomMeasureFormValues>({
    resolver: zodResolver(uomMeasureSchema),
    defaultValues: { name: measure.name },
  });

  // Starts over on every opening, so what was typed and not saved is gone
  const seedForm = useCallback(() => {
    form.reset({ name: measure.name });
    reset();
  }, [measure.name, form, reset]);

  const handleSubmit = async (input: UomMeasureFormValues) => {
    const result = await updateMeasure({ variables: { id: measure.id, input } });
    if (!result.error && ref && typeof ref !== 'function') ref.current?.dismiss();
  };

  return (
    <BottomSheet ref={ref} variant="inline" title="Rename measure" detents={['auto']} onPresent={seedForm}>
      <Form form={form}>
        <View className="gap-4 px-4 pb-4">
          {error ? (
            <StaticAlert variant="destructive" title="Couldn't rename measure" description={error.message} />
          ) : null}
          <TextField name="name" label="Name" placeholder="e.g. Hardness" autoCapitalize="words" />
          <Button isLoading={loading} onPress={() => form.handleSubmit(handleSubmit)()}>
            <Text>Save changes</Text>
          </Button>
        </View>
      </Form>
    </BottomSheet>
  );
});

RenameUomMeasureSheet.displayName = 'RenameUomMeasureSheet';
