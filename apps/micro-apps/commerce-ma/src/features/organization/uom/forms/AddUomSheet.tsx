import { BottomSheet, type BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { Button } from '@vritti/quantum-ui-native/Button';
import { Form } from '@vritti/quantum-ui-native/Form';
import { StaticAlert } from '@vritti/quantum-ui-native/StaticAlert';
import { Text } from '@vritti/quantum-ui-native/Text';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import { forwardRef, useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useCreateUom } from '../../../../hooks/organization/uom';
import { buildOwnUomSchema, type OwnUomFormValues } from '../../../../schemas/uom/uom';
import { UomSelector } from '../../../../selectors/uom';
import type { UomMeasure } from '../../../../types/uom-measures';
import { DECIMALS_FIELD, OWN_UOM_NAME_FIELDS, sizeFields } from './OwnUomFields';

interface AddUomSheetProps {
  // The measure the unit joins; null for a packing unit
  measure: UomMeasure | null;
}

const EMPTY: Partial<OwnUomFormValues> = { name: '', symbol: '', unCode: '', uomQty: 1, decimals: 0 };

// Adds a unit of the organization's own, sized in its measure's main unit or, for a packing unit, in another one
export const AddUomSheet = forwardRef<BottomSheetRef, AddUomSheetProps>(({ measure }, ref) => {
  const isSized = measure !== null && measure.mainUnitSymbol !== null;
  const [pickedSymbol, setPickedSymbol] = useState<string | null>(null);
  const baseSymbol = measure === null ? pickedSymbol : measure.mainUnitSymbol;
  const [createUom, { loading, error, reset }] = useCreateUom();
  const form = useForm<OwnUomFormValues>({
    resolver: zodResolver(buildOwnUomSchema({ isSized })),
    defaultValues: EMPTY,
  });

  const clear = useCallback(() => {
    form.reset(EMPTY);
    setPickedSymbol(null);
    reset();
  }, [form, reset]);

  const handleSubmit = async ({ unCode, baseUnitId, uomQty, baseUomQty, ...values }: OwnUomFormValues) => {
    const result = await createUom({
      variables: {
        input: {
          ...values,
          ...(measure !== null && { measure: measure.key }),
          ...(unCode && { unCode }),
          ...(baseUnitId && { baseUnitId }),
          ...((isSized || baseUnitId) && { uomQty, baseUomQty }),
        },
      },
    });
    if (!result.error && ref && typeof ref !== 'function') ref.current?.dismiss();
  };

  return (
    <BottomSheet
      ref={ref}
      variant="inline"
      title={measure === null ? 'Add packing unit' : 'Add unit'}
      detents={['auto']}
      onPresent={clear}
    >
      <Form form={form}>
        <View className="gap-4 px-4 pb-4">
          {error ? <StaticAlert variant="destructive" title="Couldn't add unit" description={error.message} /> : null}
          {OWN_UOM_NAME_FIELDS}
          {measure === null ? (
            <UomSelector
              name="baseUnitId"
              label="Always a number of"
              placeholder="Select packing unit"
              description="Only when it is the same for every item, like a dozen pieces. Leave empty for a box or a strip."
              params={{ kind: 'packing' }}
              clearable
              fieldKeys={{ additionalKeys: 'symbol' }}
              onOptionSelect={(option) => setPickedSymbol((option?.additionals?.symbol as string | undefined) ?? null)}
            />
          ) : null}
          {baseSymbol !== null ? sizeFields(baseSymbol) : null}
          {DECIMALS_FIELD}
          <Button isLoading={loading} onPress={() => form.handleSubmit(handleSubmit)()}>
            <Text>{measure === null ? 'Add packing unit' : 'Add unit'}</Text>
          </Button>
        </View>
      </Form>
    </BottomSheet>
  );
});

AddUomSheet.displayName = 'AddUomSheet';
