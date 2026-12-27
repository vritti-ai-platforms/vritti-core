import { PDFDocument } from 'pdf-lib';
import type { CustomerBillingDetailResponseDto } from '../dto/response/customer-billing-detail-response.dto';
import { CustomerBillingDocumentsService } from './customer-billing-documents.service';

const inr = (value: string) => ({ currency: 'INR' as const, value });

const tax = (code: string, name: string, rate: string, taxable: string, amount: string) => ({
  taxComponentId: `comp-${code}`,
  componentCode: code,
  componentName: name,
  rate,
  taxableValue: inr(taxable),
  taxAmount: inr(amount),
});

const invoice = (lineCount: number): CustomerBillingDetailResponseDto => ({
  id: 'invoice-1',
  legalEntityId: 'le-1',
  sellerSite: { id: 'site-wh', name: 'Kukatpally Warehouse', code: 'kkp-wh' },
  buyerLegalEntityId: 'le-1',
  buyerSite: { id: 'site-blr', name: 'Indiranagar', code: 'blr-1' },
  documentType: 'INVOICE',
  partyId: 'party-le-1',
  outboundDeliveryId: 'delivery-1',
  source: { deliveryNumber: 'DLV-00001', orderNumbers: [] },
  correctsInvoice: null,
  invoiceNumber: 'ST/26-27/00001',
  invoiceDate: '2026-12-15',
  payment: null,
  sellerRegistrationId: 'reg-ts',
  sellerRegistrationNumber: '36AAZFP5239K1ZD',
  sellerLegalName: 'PVS Pharma LLP',
  sellerAddress: {
    countryCode: 'IN',
    line1: '12 KPHB Road',
    city: 'Hyderabad',
    region: 'Telangana',
    postalCode: '500072',
  },
  buyerRegistrationId: 'reg-ka',
  buyerRegistrationNumber: '29AAZFP5239K1ZB',
  buyerLegalName: 'PVS Pharma LLP',
  buyerAddress: null,
  placeOfSupply: { id: 'juris-ka', name: 'Karnataka', regionCode: '29' },
  currencyCode: 'INR',
  exchangeRate: { fromUnits: 1, toUnits: 1 },
  subtotal: inr('100.00'),
  taxAmount: inr('5.00'),
  totalAmount: inr('105.00'),
  eInvoiceRequired: false,
  eInvoiceReference: null,
  eInvoiceAckNumber: null,
  eInvoiceAckDate: null,
  createdBy: null,
  createdAt: '2026-12-15T10:00:00.000Z',
  creditNotes: [],
  settlements: [],
  lines: Array.from({ length: lineCount }, (_, index) => ({
    id: `line-${index + 1}`,
    lineNumber: index + 1,
    correctsLineId: null,
    lineType: 'ITEM',
    orderItemId: 'order-line-1',
    inventoryItemId: 'item-1',
    itemName: 'Dolo 650 Tablet with a rather long product name that has to be shortened',
    itemSku: 'dolo-650',
    commodityCode: index % 2 === 0 ? '30049099' : null,
    uomId: 'uom-strip',
    uomSymbol: 'strip',
    unitQty: '3',
    stockQty: '30',
    unitPrice: inr('33.33'),
    taxableValue: inr('100.00'),
    taxAmount: inr('5.00'),
    lineTotal: inr('105.00'),
    taxClassId: 'class-medicines',
    taxes: [tax('igst', 'IGST', '5', '100.00', '5.00')],
  })),
  taxSummary: [tax('igst', 'IGST', '5', '100.00', '5.00')],
});

describe('CustomerBillingDocumentsService', () => {
  it('renders a one-page tax invoice named after its number', async () => {
    const { buffer, filename } = await new CustomerBillingDocumentsService().renderPdf(invoice(2));
    expect(filename).toBe('ST-26-27-00001.pdf');
    expect((await PDFDocument.load(buffer)).getPageCount()).toBe(1);
  });

  it('continues the lines on further pages', async () => {
    const { buffer } = await new CustomerBillingDocumentsService().renderPdf(invoice(60));
    expect((await PDFDocument.load(buffer)).getPageCount()).toBeGreaterThan(1);
  });

  it('renders a credit note against the invoice it corrects', async () => {
    const creditNote = {
      ...invoice(1),
      documentType: 'CREDIT_NOTE' as const,
      invoiceNumber: 'CN/26-27/00001',
      correctsInvoice: { id: 'invoice-1', invoiceNumber: 'ST/26-27/00001', invoiceDate: '2026-12-15' },
    };
    const { buffer, filename } = await new CustomerBillingDocumentsService().renderPdf(creditNote);
    expect(filename).toBe('CN-26-27-00001.pdf');
    expect((await PDFDocument.load(buffer)).getPageCount()).toBe(1);
  });
});
