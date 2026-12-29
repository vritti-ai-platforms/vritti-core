import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoiceMatching,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from './enums';
import type { DeliveryTolerances } from './purchase-deliveries';

export const PurchaseFlowStepValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  RECEIVE_WITH_INVOICE: 'RECEIVE_WITH_INVOICE',
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  SELF_INVOICE: 'SELF_INVOICE',
} as const;
export type PurchaseFlowStep = (typeof PurchaseFlowStepValues)[keyof typeof PurchaseFlowStepValues];

// How buying from a supplier runs, as three settings that do not depend on each other (SAP keeps them apart on the
// vendor's purchasing data too): what the supplier sends before the goods, how its invoice comes, and whether goods
// may arrive with no order
export interface PurchaseControls {
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
  ordering: PurchaseOrdering;
}

// The controls each order line keeps for itself, started from the supplier's or its supplier item's: what comes before
// the goods, how the line is invoiced and what its invoice is matched to, and how far its delivery may stray from what
// is ordered. Ordering stays on the order
export interface PurchaseLineControls extends Pick<PurchaseControls, 'confirmation' | 'invoicing'>, DeliveryTolerances {
  invoiceMatching: PurchaseInvoiceMatching;
}

// How an order line is invoiced
export interface PurchaseLineInvoicing {
  invoicing: PurchaseInvoicing;
  fromOwnSite: boolean;
  isEstimatedPrice: boolean;
}

// The controls with whether the supplier is one of our own sites, which moves stock instead of buying it and so
// follows none of them
export interface PurchaseWay extends PurchaseControls {
  fromOwnSite: boolean;
}

export const DEFAULT_PURCHASE_CONTROLS: PurchaseControls = {
  confirmation: PurchaseConfirmationValues.NONE,
  invoicing: PurchaseInvoicingValues.SUPPLIER_INVOICE,
  ordering: PurchaseOrderingValues.ORDER_REQUIRED,
};

// The way a record buys: its controls, from one of our own sites when it names a supplying site
export function purchaseWayOf(record: PurchaseControls & { supplyingSiteId: string | null }): PurchaseWay {
  return {
    confirmation: record.confirmation,
    invoicing: record.invoicing,
    ordering: record.ordering,
    fromOwnSite: record.supplyingSiteId !== null,
  };
}

// Whether goods are ordered on a purchase order before anything arrives; stock from one of our own sites always is
export function ordersFirst(way: Pick<PurchaseWay, 'ordering' | 'fromOwnSite'>): boolean {
  return way.fromOwnSite || way.ordering === PurchaseOrderingValues.ORDER_REQUIRED;
}

// Whether goods are received with no order, their purchase order made behind them
export function receivedDirectly(way: Pick<PurchaseWay, 'ordering' | 'fromOwnSite'>): boolean {
  return !ordersFirst(way);
}

// Whether the supplier's invoice arrives with the goods and both post together
export function invoicedWithGoods(way: Pick<PurchaseWay, 'invoicing' | 'fromOwnSite'>): boolean {
  return !way.fromOwnSite && way.invoicing === PurchaseInvoicingValues.INVOICE_WITH_GOODS;
}

// Whether we draft a line's invoice ourselves from each receipt at the order's price; an estimated price is not agreed,
// so such a line waits for the supplier's invoice (SAP allows no estimated price on a line under ERS)
export function selfInvoiced(line: PurchaseLineInvoicing): boolean {
  return !line.fromOwnSite && line.invoicing === PurchaseInvoicingValues.SELF_INVOICING && !line.isEstimatedPrice;
}

// Whether a line's invoice comes from the supplier after the goods and is matched to the order and the receipt
export function supplierInvoiced(line: PurchaseLineInvoicing): boolean {
  return !line.fromOwnSite && !invoicedWithGoods(line) && !selfInvoiced(line);
}

// Whether goods arrive with no order and their invoice comes after (or is drafted by us)
export function receivedFirst(way: PurchaseWay): boolean {
  return receivedDirectly(way) && !invoicedWithGoods(way);
}

// Whether goods and their invoice arrive together with no order
export function receivedWithInvoice(way: PurchaseWay): boolean {
  return receivedDirectly(way) && invoicedWithGoods(way);
}

// Whether a line may stay unpriced: until the invoice that comes with or after goods received with no order prices
// it, or for good when one of our own sites supplies it
export function allowsUnpriced(way: PurchaseWay): boolean {
  return way.fromOwnSite || receivedDirectly(way);
}

// The documents buying this way goes through, in order
export function purchaseFlowSteps(way: PurchaseWay): PurchaseFlowStep[] {
  const { PURCHASE_ORDER, ORDER_CONFIRMATION, INBOUND_DELIVERY, GOODS_RECEIPT, RECEIVE_WITH_INVOICE } =
    PurchaseFlowStepValues;
  if (way.fromOwnSite) return [PURCHASE_ORDER, INBOUND_DELIVERY, GOODS_RECEIPT];
  const steps: PurchaseFlowStep[] = [];
  if (ordersFirst(way)) {
    steps.push(PURCHASE_ORDER);
    if (way.confirmation === PurchaseConfirmationValues.ORDER_CONFIRMATION) steps.push(ORDER_CONFIRMATION);
    if (way.confirmation === PurchaseConfirmationValues.INBOUND_DELIVERY) steps.push(INBOUND_DELIVERY);
  }
  if (invoicedWithGoods(way)) return [...steps, RECEIVE_WITH_INVOICE];
  return [
    ...steps,
    GOODS_RECEIPT,
    way.invoicing === PurchaseInvoicingValues.SELF_INVOICING
      ? PurchaseFlowStepValues.SELF_INVOICE
      : PurchaseFlowStepValues.SUPPLIER_INVOICE,
  ];
}

// What is wrong with a set of controls, each on its field: goods that arrive with no order have no order to confirm
// or to announce a shipment against
export function purchaseControlsErrors(controls: PurchaseControls): { field: string; message: string }[] {
  const withoutOrder = controls.ordering === PurchaseOrderingValues.RECEIPT_WITHOUT_ORDER_ALLOWED;
  if (withoutOrder && controls.confirmation !== PurchaseConfirmationValues.NONE) {
    return [{ field: 'confirmation', message: 'Goods received with no order have nothing to confirm or announce' }];
  }
  return [];
}

// Whether the order line with these columns is self-invoiced, given whether its supplier is one of our own sites
export function selfInvoicedSql(
  columns: { invoicing: AnyPgColumn; isEstimatedPrice: AnyPgColumn },
  fromOwnSite: SQL,
): SQL {
  return sql`(not ${fromOwnSite} and ${columns.invoicing}::text = ${PurchaseInvoicingValues.SELF_INVOICING} and not ${columns.isEstimatedPrice})`;
}
