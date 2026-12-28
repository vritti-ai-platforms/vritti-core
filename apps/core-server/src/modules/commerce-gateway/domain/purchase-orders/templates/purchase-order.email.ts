import type { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { type Address, addressText } from '@vritti/api-sdk/address';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';

export interface PurchaseOrderEmailItem {
  inventoryItemId: string;
  inventoryItemName: string | null;
  // The supplier's code and name for the item when it was ordered; the name is printed instead of the item's
  supplierItemCode: string | null;
  supplierItemName: string | null;
  mrp: CurrencyAmountDto | null;
  uomQty: number;
  unitPrice: CurrencyAmountDto | null;
  // Set when the price was agreed for what the goods hold; the unit price is then what it comes to at the usual content
  contentPrice: ContentPriceResponseDto | null;
  isEstimatedPrice: boolean;
  totalPrice: CurrencyAmountDto | null;
}

// What stands for the total of an order no invoice follows
export const NO_INVOICE_TOTAL = 'No invoice';

export const ESTIMATED_PRICE_NOTE = '* Estimated price — invoice at the actual price.';

// Names a line as the supplier knows it: its name for the item (else the item's), then its code
export function itemLabel(item: PurchaseOrderEmailItem): string {
  const name = item.supplierItemName ?? item.inventoryItemName ?? item.inventoryItemId;
  return item.supplierItemCode ? `${name} · ${item.supplierItemCode}` : name;
}

// What follows a line's name: its MRP, and the price of the content where that is what was agreed
export function itemTerms(item: PurchaseOrderEmailItem): string {
  const terms = [
    item.mrp && `MRP ${formatAmount(item.mrp)}`,
    item.contentPrice && `${formatAmount(item.contentPrice.unitPrice)} per ${item.contentPrice.uomSymbol}`,
  ].filter(Boolean);
  return terms.length > 0 ? ` (${terms.join(', ')})` : '';
}

// Formats a line's unit price, starred when it is an estimate
export function formatUnitPrice(item: PurchaseOrderEmailItem): string {
  return `${formatAmount(item.unitPrice)}${item.isEstimatedPrice ? ' *' : ''}`;
}

export interface PurchaseOrderEmailData {
  poNumber: string | null;
  status: string;
  orderDate: string;
  latestExpectedDeliveryDate: string | null;
  notes: string | null;
  // Whether it is between two sites of ours with no invoice, and so has no prices
  withoutInvoice: boolean;
  totalAmount: CurrencyAmountDto | null;
  items: PurchaseOrderEmailItem[];
}

export interface SupplierEmailData {
  name: string | null;
  contactName: string | null;
  address: Address | null;
  email: string | null;
  phone: string | null;
}

// Lists the supplier's contact lines printed under its name: attention, address, email and phone, each when known
export function supplierContactLines(supplier: SupplierEmailData): { label: string; value: string }[] {
  return [
    { label: 'Attn', value: supplier.contactName },
    { label: 'Address', value: supplier.address && addressText(supplier.address, { singleLine: true }) },
    { label: 'Email', value: supplier.email },
    { label: 'Phone', value: supplier.phone },
  ].filter((line): line is { label: string; value: string } => Boolean(line.value));
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-US');
}

// Returns a display string for a CurrencyAmountDto, e.g. "INR 99.99"
function formatAmount(value: CurrencyAmountDto | null): string {
  if (value == null) return '-';
  return `${value.currency} ${value.value}`;
}

// Returns numeric total from totalAmount or sums item totalPrices (same currency assumed)
function resolveTotalAmountDisplay(po: PurchaseOrderEmailData): string {
  if (po.withoutInvoice) return NO_INVOICE_TOTAL;
  if (po.totalAmount != null) return formatAmount(po.totalAmount);
  const currency = po.items.find((i) => i.totalPrice != null)?.totalPrice?.currency ?? '';
  const sum = po.items.reduce((acc, item) => acc + Number(item.totalPrice?.value ?? 0), 0);
  return currency ? `${currency} ${sum.toFixed(2)}` : '-';
}

export function buildPurchaseOrderEmailHtml(po: PurchaseOrderEmailData, supplier: SupplierEmailData): string {
  const totalAmountDisplay = resolveTotalAmountDisplay(po);
  const poNumber = escapeHtml(po.poNumber ?? '-');
  const supplierName = escapeHtml(supplier.name ?? '-');
  const notes = escapeHtml(po.notes ?? '-');
  const supplierContactRows = supplierContactLines(supplier)
    .map(
      (line) => `
        <tr>
          <td style="padding: 6px 0;"><strong>${line.label}</strong></td>
          <td style="padding: 6px 0;">${escapeHtml(line.value)}</td>
        </tr>`,
    )
    .join('');
  const lineItems = po.items
    .map((item, index) => {
      const itemName = escapeHtml(`${itemLabel(item)}${itemTerms(item)}`);
      return `
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${index + 1}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${itemName}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">${item.uomQty}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">${formatUnitPrice(item)}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">${formatAmount(item.totalPrice)}</td>
        </tr>
      `;
    })
    .join('');

  return `
<!DOCTYPE html>
<html>
  <body style="font-family: Arial, sans-serif; color: #111827; margin: 0; padding: 24px; background: #f9fafb;">
    <div style="max-width: 800px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
      <h2 style="margin: 0 0 16px;">Purchase Order ${poNumber}</h2>
      <p style="margin: 0 0 20px;">Please find the purchase order details below.</p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="padding: 6px 0;"><strong>Supplier</strong></td>
          <td style="padding: 6px 0;">${supplierName}</td>
        </tr>${supplierContactRows}
        <tr>
          <td style="padding: 6px 0;"><strong>Status</strong></td>
          <td style="padding: 6px 0;">${escapeHtml(po.status)}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0;"><strong>Order Date</strong></td>
          <td style="padding: 6px 0;">${formatDate(po.orderDate)}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0;"><strong>Expected Delivery</strong></td>
          <td style="padding: 6px 0;">${formatDate(po.latestExpectedDeliveryDate)}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0;"><strong>Notes</strong></td>
          <td style="padding: 6px 0;">${notes}</td>
        </tr>
      </table>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <thead>
          <tr style="background: #f3f4f6;">
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: left;">#</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: left;">Item</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">Ordered</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">Unit Price</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right;">Line Total</th>
          </tr>
        </thead>
        <tbody>${lineItems}</tbody>
      </table>
      ${po.items.some((item) => item.isEstimatedPrice) ? `<p style="margin: 0 0 16px; font-size: 12px; color: #6b7280;">${ESTIMATED_PRICE_NOTE}</p>` : ''}

      <p style="margin: 0;"><strong>Total Amount:</strong> ${totalAmountDisplay}</p>
    </div>
  </body>
</html>
`.trim();
}

export function buildPurchaseOrderEmailText(po: PurchaseOrderEmailData, supplier: SupplierEmailData): string {
  const totalAmountDisplay = resolveTotalAmountDisplay(po);
  const itemLines = po.items
    .map((item, index) => {
      const itemName = `${itemLabel(item)}${itemTerms(item)}`;
      return `${index + 1}. ${itemName} | Qty: ${item.uomQty} | Unit: ${formatUnitPrice(item)} | Total: ${formatAmount(item.totalPrice)}`;
    })
    .join('\n');

  return [
    `Purchase Order ${po.poNumber ?? '-'}`,
    '',
    `Supplier: ${supplier.name ?? '-'}`,
    ...supplierContactLines(supplier).map((line) => `${line.label}: ${line.value}`),
    `Status: ${po.status}`,
    `Order Date: ${formatDate(po.orderDate)}`,
    `Expected Delivery: ${formatDate(po.latestExpectedDeliveryDate)}`,
    `Notes: ${po.notes ?? '-'}`,
    '',
    'Line Items:',
    itemLines || '-',
    ...(po.items.some((item) => item.isEstimatedPrice) ? [ESTIMATED_PRICE_NOTE] : []),
    '',
    `Total Amount: ${totalAmountDisplay}`,
  ].join('\n');
}
