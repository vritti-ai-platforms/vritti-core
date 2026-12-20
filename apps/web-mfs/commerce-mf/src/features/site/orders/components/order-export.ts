import { addressText } from '@vritti/quantum-ui/address';
import type { ImportExportConfig } from '@vritti/quantum-ui/DataTable';
import Decimal from '@vritti/quantum-ui/decimal';
import type { Formatters } from '@vritti/quantum-ui/hooks';
import { minorToMajor } from '@vritti/quantum-ui/money';
import { OUTBOUND_DELIVERY_SHIPMENT_STATUS } from '@/components/outbound-deliveries/outbound-delivery-labels';
import type { OrderRow } from '@/schemas/orders';
import { ORDER_CHANNEL_LABELS, ORDER_MONEY_STATUS, ORDER_STATUS, ORDER_TYPE_LABELS } from './order-labels';

// The selected orders as a spreadsheet: who the order is for and where it goes, its state, what was packed, and its
// amounts in the order's currency as plain numbers; the weight stays empty until every package is sealed
export function orderExport(fmt: Formatters): ImportExportConfig<OrderRow> {
  return {
    filename: 'orders',
    columns: [
      { key: 'orderNumber', label: 'Order #' },
      { key: 'placedAt', label: 'Placed At' },
      { key: 'type', label: 'Type' },
      { key: 'channel', label: 'Channel' },
      { key: 'partyName', label: 'Party Name' },
      { key: 'phone', label: 'Phone' },
      { key: 'address', label: 'Address' },
      { key: 'postalCode', label: 'Postal Code' },
      { key: 'status', label: 'Status' },
      { key: 'shipmentStatus', label: 'Shipment Status' },
      { key: 'paymentStatus', label: 'Payment Status' },
      { key: 'onHold', label: 'On Hold' },
      { key: 'itemQuantity', label: 'Items' },
      { key: 'packageCount', label: 'Packages' },
      { key: 'weightKg', label: 'Weight (kg)' },
      { key: 'currencyCode', label: 'Currency' },
      { key: 'subtotal', label: 'Subtotal' },
      { key: 'taxAmount', label: 'Tax' },
      { key: 'serviceCharge', label: 'Service Charge' },
      { key: 'deliveryCharge', label: 'Delivery Charge' },
      { key: 'discountAmount', label: 'Discount' },
      { key: 'totalAmount', label: 'Total' },
    ],
    transformExportRow: (order) => {
      const major = (minor: string) => minorToMajor(minor, order.currencyCode);
      return {
        orderNumber: order.orderNumber,
        placedAt: fmt.dateTime(order.placedAt).primary,
        type: ORDER_TYPE_LABELS[order.type],
        channel: ORDER_CHANNEL_LABELS[order.channel],
        partyName: order.customerName,
        phone: order.customerPhone,
        address: order.shipmentAddress && addressText(order.shipmentAddress, { singleLine: true }),
        postalCode: order.shipmentAddress?.postalCode,
        status: ORDER_STATUS[order.status].label,
        shipmentStatus: order.shipmentStatus && OUTBOUND_DELIVERY_SHIPMENT_STATUS[order.shipmentStatus].label,
        paymentStatus: order.paymentStatus && ORDER_MONEY_STATUS[order.paymentStatus].label,
        onHold: order.onHold ? 'Yes' : 'No',
        itemQuantity: order.itemQuantity,
        packageCount: order.packageCount,
        weightKg: order.packedWeightGrams === null ? null : new Decimal(order.packedWeightGrams).div(1000).toString(),
        currencyCode: order.currencyCode,
        subtotal: major(order.subtotal),
        taxAmount: major(order.taxAmount),
        serviceCharge: major(order.serviceCharge),
        deliveryCharge: major(order.deliveryCharge),
        discountAmount: major(order.discountAmount),
        totalAmount: major(order.totalAmount),
      };
    },
  };
}
