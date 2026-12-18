import { addressText } from '@vritti/quantum-ui/address';
import type { ImportExportConfig } from '@vritti/quantum-ui/DataTable';
import type { Formatters } from '@vritti/quantum-ui/hooks';
import { minorToMajor } from '@vritti/quantum-ui/money';
import type { OrderData } from '@/schemas/orders';
import {
  ORDER_CHANNEL_LABELS,
  ORDER_MONEY_STATUS,
  ORDER_SHIPMENT_STATUS,
  ORDER_STATUS,
  ORDER_TYPE_LABELS,
} from './order-labels';

// The selected orders as a spreadsheet: who the order is for and where it goes, its state, and its amounts in the
// order's currency as plain numbers
export function orderExport(fmt: Formatters): ImportExportConfig<OrderData> {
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
        shipmentStatus: order.shipmentStatus && ORDER_SHIPMENT_STATUS[order.shipmentStatus].label,
        paymentStatus: ORDER_MONEY_STATUS[order.paymentStatus].label,
        onHold: order.onHold ? 'Yes' : 'No',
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
