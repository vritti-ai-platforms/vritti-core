import type { SupplierBillingDetailResponseDto } from '../dto/response/supplier-billing-response.dto';

export interface SelfInvoiceSupplier {
  name: string | null;
  email: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// The self-invoice email: we billed ourselves for what we received, on the supplier's behalf, under the self-billing
// agreement; the PDF is attached
export function buildSelfInvoiceEmailHtml(
  invoice: SupplierBillingDetailResponseDto,
  supplier: SelfInvoiceSupplier,
  buyerName: string,
): string {
  const total = `${invoice.totalAmount.currency} ${invoice.totalAmount.value}`;
  return `<!doctype html>
<html><body style="font-family:Helvetica,Arial,sans-serif;color:#111827;font-size:14px;line-height:1.5">
<p>Dear ${escapeHtml(supplier.name ?? 'Supplier')},</p>
<p>Under our self-billing agreement, ${escapeHtml(buyerName)} has issued self-billed invoice
<strong>${escapeHtml(invoice.documentNumber)}</strong> dated ${escapeHtml(invoice.documentDate)} on your behalf for the
goods we received${invoice.poNumbers.length > 0 ? ` on ${escapeHtml(invoice.poNumbers.join(', '))}` : ''}.</p>
<p>Total: <strong>${escapeHtml(total)}</strong>, due ${escapeHtml(invoice.dueDate)}.</p>
<p>The invoice is attached. Please tell us within the agreed period if anything on it is not right.</p>
<p>Regards,<br/>${escapeHtml(buyerName)}</p>
</body></html>`;
}

export function buildSelfInvoiceEmailText(
  invoice: SupplierBillingDetailResponseDto,
  supplier: SelfInvoiceSupplier,
  buyerName: string,
): string {
  const orders = invoice.poNumbers.length > 0 ? ` on ${invoice.poNumbers.join(', ')}` : '';
  return [
    `Dear ${supplier.name ?? 'Supplier'},`,
    '',
    `Under our self-billing agreement, ${buyerName} has issued self-billed invoice ${invoice.documentNumber} dated ${invoice.documentDate} on your behalf for the goods we received${orders}.`,
    `Total: ${invoice.totalAmount.currency} ${invoice.totalAmount.value}, due ${invoice.dueDate}.`,
    '',
    'The invoice is attached. Please tell us within the agreed period if anything on it is not right.',
    '',
    `Regards,`,
    buyerName,
  ].join('\n');
}
