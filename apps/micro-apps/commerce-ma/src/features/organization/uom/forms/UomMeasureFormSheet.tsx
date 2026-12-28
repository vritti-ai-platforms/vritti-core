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
import { useCreateUomMeasure, useUpdateUomMeasure } from '../../../../hooks/organization/uom-measures';
import { type UomMeasureFormValues, uomMeasureSchema } from '../../../../schemas/uom-measures/uom-measure';
import type { UomMeasure } from '../../../../types/uom-measures';

interface UomMeasureFormSheetProps {
  // The measure being renamed, or null to add one
  editing: UomMeasure | null;
}

// Adds a measure of the organization's own, or renames one
export const UomMeasureFormSheet = forwardRef<BottomSheetRef, UomMeasureFormSheetProps>(({ editing }, ref) => {
  const [createMeasure, { loading: creating, error: createError, reset: resetCreate }] = useCreateUomMeasure();
  const [updateMeasure, { loading: updating, error: updateError, reset: resetUpdate }] = useUpdateUomMeasure();
  const id = editing === null ? null : editing.id;
  const submitError = editing ? updateError : createError;

  const form = useForm<UomMeasureFormValues>({
    resolver: zodResolver(uomMeasureSchema),
    defaultValues: { name: editing ? editing.name : '' },
  });

  // Starts over on every opening, so what was typed and not saved is gone
  const seedForm = useCallback(() => {
    form.reset({ name: editing ? editing.name : '' });
    resetCreate();
    resetUpdate();
  }, [editing, form, resetCreate, resetUpdate]);

  const handleSubmit = async (input: UomMeasureFormValues) => {
    const result =
      id === null ? await createMeasure({ variables: { input } }) : await updateMeasure({ variables: { id, input } });
    if (!result.error && ref && typeof ref !== 'function') ref.current?.dismiss();
  };

  return (
    <BottomSheet
      ref={ref}
      variant="inline"
      title={editing ? 'Rename measure' : 'Add measure'}
      detents={['auto']}
      onPresent={seedForm}
    >
      <Form form={form}>
        <View className="gap-4 px-4 pb-4">
          {submitError ? (
            <StaticAlert
              variant="destructive"
              title={editing ? "Couldn't rename measure" : "Couldn't add measure"}
              description={submitError.message}
            />
          ) : null}
          <TextField name="name" label="Name" placeholder="e.g. Hardness" autoCapitalize="words" />
          <Button isLoading={creating || updating} onPress={form.handleSubmit(handleSubmit)}>
            <Text>{editing ? 'Save changes' : 'Add measure'}</Text>
          </Button>
        </View>
      </Form>
    </BottomSheet>
  );
});

UomMeasureFormSheet.displayName = 'UomMeasureFormSheet';
