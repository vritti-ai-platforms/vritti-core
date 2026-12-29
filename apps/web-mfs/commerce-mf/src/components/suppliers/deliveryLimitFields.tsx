import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { MOST_OVER_DELIVERY_PCT, MOST_UNDER_DELIVERY_PCT } from '@/schemas/purchase-controls';

interface DeliveryLimitFieldsOptions {
  // Whether any quantity over what is ordered is accepted, so there is no percentage to enter
  unlimited: boolean;
  disabled?: boolean;
  // What an empty field stands for, where the percentages may be left empty
  emptyMeans?: { under: string; over: string };
}

// How far a delivery may stray from what is ordered, returned as elements so they sit directly in the form
export function deliveryLimitFields({ unlimited, disabled = false, emptyMeans }: DeliveryLimitFieldsOptions) {
  return (
    <>
      <TextField
        name="underDeliveryTolerancePct"
        label="Short Delivery Accepted (%)"
        type="number"
        min={0}
        max={MOST_UNDER_DELIVERY_PCT}
        decimals={2}
        placeholder="e.g. 5"
        disabled={disabled}
        description={emptyMeans ? emptyMeans.under : 'A delivery this much short still counts as complete'}
      />
      <TextField
        name="overDeliveryTolerancePct"
        label="Extra Delivery Accepted (%)"
        type="number"
        min={0}
        max={MOST_OVER_DELIVERY_PCT}
        decimals={2}
        placeholder="e.g. 5"
        disabled={disabled || unlimited}
        description={
          unlimited
            ? 'Any extra quantity is accepted'
            : emptyMeans
              ? emptyMeans.over
              : 'More than this over the order cannot be received'
        }
      />
      <Switch
        name="unlimitedOverDelivery"
        label="Accept Any Extra Quantity"
        disabled={disabled}
        description="Nothing is refused for being more than ordered"
      />
    </>
  );
}
