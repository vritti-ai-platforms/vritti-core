import { DatePicker } from '@vritti/quantum-ui-native/DatePicker';
import { type DateRange, DateRangePicker } from '@vritti/quantum-ui-native/DateRangePicker';
import { DateTimePicker } from '@vritti/quantum-ui-native/DateTimePicker';
import { type DateTimeRange, DateTimeRangePicker } from '@vritti/quantum-ui-native/DateTimeRangePicker';
import { FormattedDate } from '@vritti/quantum-ui-native/FormattedDate';
import { PushNavigator, type PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { ScreenContainer } from '@vritti/quantum-ui-native/ScreenContainer';
import { ScreenHeader } from '@vritti/quantum-ui-native/ScreenHeader';
import { Text } from '@vritti/quantum-ui-native/Text';
import { useState } from 'react';
import { View } from 'react-native';

function OrdersForm() {
  const [orderDate, setOrderDate] = useState<string>();
  const [deliveryWindow, setDeliveryWindow] = useState<DateRange | undefined>(undefined);
  const [orderPlacedAt, setOrderPlacedAt] = useState<string>();
  const [deliverySlot, setDeliverySlot] = useState<DateTimeRange | undefined>(undefined);

  return (
    <ScreenContainer scrollable>
      <View className="gap-5 p-4">
        <View className="gap-4">
          <DatePicker
            label="Order date"
            clearable
            value={orderDate}
            onChange={(date) => {
              console.log('[orders] order date change', date);
              setOrderDate(date ?? undefined);
            }}
          />
          <DateRangePicker
            label="Delivery window"
            clearable
            value={deliveryWindow}
            onChange={(range) => {
              console.log('[orders] delivery window change', range);
              setDeliveryWindow(range);
            }}
          />

          <DateTimePicker
            label="Order placed at"
            clearable
            value={orderPlacedAt}
            onChange={(value) => {
              console.log('[orders] order placed at change', value);
              setOrderPlacedAt(value);
            }}
          />
          {orderPlacedAt ? (
            <View className="gap-1">
              <Text className="text-xs text-muted-foreground">Stored UTC: {orderPlacedAt}</Text>
              <Text className="text-sm text-foreground">
                Rendered in BU zone: <FormattedDate value={orderPlacedAt} />
              </Text>
            </View>
          ) : null}

          <DateTimeRangePicker
            label="Delivery slot (with time)"
            clearable
            value={deliverySlot}
            onChange={(range) => {
              console.log('[orders] delivery slot change', range);
              setDeliverySlot(range);
            }}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const screens: ReadonlyArray<PushScreenConfig<'OrdersForm'>> = [
  {
    name: 'OrdersForm',
    component: OrdersForm,
    header: () => <ScreenHeader title="Orders" subtitle="Select the order and delivery dates." />,
  },
];

export default function OrdersScreen() {
  return <PushNavigator initialRoute="OrdersForm" screens={screens} />;
}
