import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, desc, eq, getColumns, inArray, isNotNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type CustomerBilling,
  CustomerBillingDocumentTypeValues,
  customerBilling,
  customerBillingPayments,
  inventoryItems,
  orderItems,
  orders,
  outboundDeliveries,
  outboundDeliveryItems,
  parties,
  partyTaxRegistrations,
  paymentTerms,
  type TaxRegistrationScheme,
  taxJurisdictions,
  uom,
} from '@/db/schema';
import type { CustomerBillingRow } from '../dto/entity/customer-billing.dto';
import type {
  CustomerBillingDetailRow,
  CustomerBillingPlaceOfSupply,
  CustomerBillingRef,
  CustomerBillingSource,
} from '../dto/entity/customer-billing-detail.dto';

export interface InvoiceRegistration {
  id: string;
  partyLegalEntityId: string | null;
  partyLegalName: string | null;
  countryCode: string;
  jurisdictionId: string | null;
  registrationNumber: string;
  scheme: TaxRegistrationScheme;
  isActive: boolean;
  eInvoicingRequired: boolean;
}

// What an invoice is owed in all, how much of it credit notes took back and how much was paid, in minor units
export interface InvoiceBalance {
  totalAmount: bigint;
  creditedAmount: bigint;
  paidAmount: bigint;
}

export type CreditNoteRow = Pick<
  CustomerBilling,
  'id' | 'invoiceNumber' | 'invoiceDate' | 'outboundDeliveryId' | 'currencyCode' | 'totalAmount' | 'createdAt'
>;

// What one legal entity's invoices to another come to, in one currency, in minor units
export interface IntercompanyBalanceRow {
  sellerLegalEntityId: string;
  buyerLegalEntityId: string;
  currencyCode: string;
  openInvoiceCount: number;
  invoicedAmount: bigint;
  creditedAmount: bigint;
  paidAmount: bigint;
}

const qb = new QueryBuilder();
const creditNotes = alias(customerBilling, 'credit_notes');
const correctedInvoices = alias(customerBilling, 'corrected_invoices');

// What the credit notes correcting the outer invoice take back, 0 without any
function creditedAmountSql(invoiceId: SQL | typeof customerBilling.id): SQL<bigint> {
  return sql<bigint>`coalesce((${qb
    .select({ total: sql`sum(${creditNotes.totalAmount})` })
    .from(creditNotes)
    .where(eq(creditNotes.correctsInvoiceId, invoiceId))}), 0)`.mapWith(BigInt);
}

// What was paid against the outer invoice, 0 before any payment
function paidAmountSql(invoiceId: SQL | typeof customerBilling.id): SQL<bigint> {
  return sql<bigint>`coalesce((${qb
    .select({ total: sql`sum(${customerBillingPayments.amount})` })
    .from(customerBillingPayments)
    .where(eq(customerBillingPayments.customerBillingId, invoiceId))}), 0)`.mapWith(BigInt);
}

export interface InvoiceItem {
  id: string;
  name: string;
  sku: string;
  commodityCode: string | null;
  taxClassId: string | null;
}

export interface InvoiceUnit {
  id: string;
  symbol: string;
}

// The numbers of the orders whose lines the delivery joined beside it carries; empty where the request can't read them
const deliveryOrderNumbers = sql`coalesce((${new QueryBuilder()
  .select({ numbers: sql`array_agg(distinct ${orders.orderNumber})` })
  .from(outboundDeliveryItems)
  .innerJoin(orderItems, eq(orderItems.id, outboundDeliveryItems.orderItemId))
  .innerJoin(orders, eq(orders.id, orderItems.orderId))
  .where(eq(outboundDeliveryItems.outboundDeliveryId, outboundDeliveries.id))}), '{}')`;

@Injectable()
export class CustomerBillingDomainRepository extends PrimaryBaseRepository<typeof customerBilling> {
  constructor(database: PrimaryDatabaseService) {
    super(database, customerBilling);
  }

  // Loads an invoice with the numbers of the order and delivery it bills (where the request reads them), the
  // jurisdiction its place of supply names, the name of its payment term and, on a credit note, the invoice it corrects
  findDetailById(id: string): Promise<CustomerBillingDetailRow | undefined> {
    return this.findById<CustomerBillingDetailRow>(id, {
      select: {
        ...getColumns(customerBilling),
        source: sql<CustomerBillingSource | null>`case when ${outboundDeliveries.id} is null then null
          else json_build_object('deliveryNumber', ${outboundDeliveries.deliveryNumber}, 'orderNumbers', ${deliveryOrderNumbers}) end`,
        placeOfSupply: sql<CustomerBillingPlaceOfSupply | null>`case when ${taxJurisdictions.id} is null then null
          else json_build_object('id', ${taxJurisdictions.id}, 'name', ${taxJurisdictions.name}, 'regionCode', ${taxJurisdictions.regionCode}) end`,
        paymentTermName: paymentTerms.name,
        correctsInvoice: sql<CustomerBillingRef | null>`case when ${correctedInvoices.id} is null then null
          else json_build_object('id', ${correctedInvoices.id}, 'invoiceNumber', ${correctedInvoices.invoiceNumber}, 'invoiceDate', ${correctedInvoices.invoiceDate}) end`,
      },
      joins: [
        {
          table: taxJurisdictions,
          on: eq(taxJurisdictions.id, customerBilling.placeOfSupplyJurisdictionId),
          type: 'left',
        },
        { table: paymentTerms, on: eq(paymentTerms.id, customerBilling.paymentTermId), type: 'left' },
        { table: correctedInvoices, on: eq(correctedInvoices.id, customerBilling.correctsInvoiceId), type: 'left' },
        { table: outboundDeliveries, on: eq(outboundDeliveries.id, customerBilling.outboundDeliveryId), type: 'left' },
      ],
    });
  }

  // The invoice a delivery was billed on
  async findInvoiceOfDelivery(outboundDeliveryId: string): Promise<CustomerBilling | undefined> {
    const [invoice] = await this.db
      .select()
      .from(customerBilling)
      .where(
        and(
          eq(customerBilling.outboundDeliveryId, outboundDeliveryId),
          eq(customerBilling.documentType, CustomerBillingDocumentTypeValues.INVOICE),
        ),
      )
      .limit(1);
    return invoice;
  }

  // Returns what an invoice is owed, what credit notes took back of it and what was paid
  async findBalance(id: string): Promise<InvoiceBalance> {
    const [row] = await this.db
      .select({
        totalAmount: customerBilling.totalAmount,
        creditedAmount: creditedAmountSql(customerBilling.id),
        paidAmount: paidAmountSql(customerBilling.id),
      })
      .from(customerBilling)
      .where(eq(customerBilling.id, id));
    return row;
  }

  // Returns the credit notes correcting an invoice, newest first
  findCreditNotes(invoiceId: string): Promise<CreditNoteRow[]> {
    return this.findAllWithSelect<CreditNoteRow>({
      select: {
        id: customerBilling.id,
        invoiceNumber: customerBilling.invoiceNumber,
        invoiceDate: customerBilling.invoiceDate,
        outboundDeliveryId: customerBilling.outboundDeliveryId,
        currencyCode: customerBilling.currencyCode,
        totalAmount: customerBilling.totalAmount,
        createdAt: customerBilling.createdAt,
      },
      where: eq(customerBilling.correctsInvoiceId, invoiceId),
      orderBy: [desc(customerBilling.invoiceDate), desc(customerBilling.invoiceNumber)],
    });
  }

  // Totals, per pair of legal entities and currency, what the invoices owed between them come to and what credit notes
  // and payments took off them
  findIntercompanyBalances(): Promise<IntercompanyBalanceRow[]> {
    const credited = creditedAmountSql(customerBilling.id);
    const paid = paidAmountSql(customerBilling.id);
    return this.db
      .select({
        sellerLegalEntityId: customerBilling.legalEntityId,
        // An invoice owed between our companies always names the buying one
        buyerLegalEntityId: sql<string>`${customerBilling.buyerLegalEntityId}`,
        currencyCode: customerBilling.currencyCode,
        openInvoiceCount:
          sql<number>`count(*) filter (where ${customerBilling.totalAmount} > ${credited} + ${paid})`.mapWith(Number),
        invoicedAmount: sql<bigint>`sum(${customerBilling.totalAmount})`.mapWith(BigInt),
        creditedAmount: sql<bigint>`sum(${credited})`.mapWith(BigInt),
        paidAmount: sql<bigint>`sum(${paid})`.mapWith(BigInt),
      })
      .from(customerBilling)
      .where(
        and(
          eq(customerBilling.documentType, CustomerBillingDocumentTypeValues.INVOICE),
          isNotNull(customerBilling.paymentStatus),
        ),
      )
      .groupBy(customerBilling.legalEntityId, customerBilling.buyerLegalEntityId, customerBilling.currencyCode)
      .orderBy(customerBilling.legalEntityId, customerBilling.buyerLegalEntityId, customerBilling.currencyCode);
  }

  // Returns one page of invoices matching an already-built where clause
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: CustomerBillingRow[]; count: number }> {
    return this.findAllAndCount<CustomerBillingRow>({
      select: {
        id: customerBilling.id,
        legalEntityId: customerBilling.legalEntityId,
        siteId: customerBilling.siteId,
        buyerLegalEntityId: customerBilling.buyerLegalEntityId,
        buyerSiteId: customerBilling.buyerSiteId,
        correctsInvoiceId: customerBilling.correctsInvoiceId,
        documentType: customerBilling.documentType,
        partyId: customerBilling.partyId,
        buyerLegalName: customerBilling.buyerLegalName,
        outboundDeliveryId: customerBilling.outboundDeliveryId,
        invoiceNumber: customerBilling.invoiceNumber,
        invoiceDate: customerBilling.invoiceDate,
        dueDate: customerBilling.dueDate,
        paymentStatus: customerBilling.paymentStatus,
        eInvoiceRequired: customerBilling.eInvoiceRequired,
        eInvoiceReference: customerBilling.eInvoiceReference,
        sellerRegistrationNumber: customerBilling.sellerRegistrationNumber,
        buyerRegistrationNumber: customerBilling.buyerRegistrationNumber,
        currencyCode: customerBilling.currencyCode,
        subtotal: customerBilling.subtotal,
        taxAmount: customerBilling.taxAmount,
        totalAmount: customerBilling.totalAmount,
        createdAt: customerBilling.createdAt,
      },
      ...options,
    });
  }

  // Returns the given tax registrations with their party's legal entity and legal name
  findRegistrations(ids: string[]): Promise<InvoiceRegistration[]> {
    return this.db
      .select({
        id: partyTaxRegistrations.id,
        partyLegalEntityId: parties.legalEntityId,
        partyLegalName: parties.legalName,
        countryCode: partyTaxRegistrations.countryCode,
        jurisdictionId: partyTaxRegistrations.jurisdictionId,
        registrationNumber: partyTaxRegistrations.registrationNumber,
        scheme: partyTaxRegistrations.scheme,
        isActive: partyTaxRegistrations.isActive,
        eInvoicingRequired: partyTaxRegistrations.eInvoicingRequired,
      })
      .from(partyTaxRegistrations)
      .innerJoin(parties, eq(parties.id, partyTaxRegistrations.partyId))
      .where(inArray(partyTaxRegistrations.id, ids));
  }

  // The legal name of a legal entity's party, which a seller without a tax registration bills under; null when unset
  async findLegalEntityLegalName(legalEntityId: string): Promise<string | null | undefined> {
    const [row] = await this.db
      .select({ legalName: parties.legalName })
      .from(parties)
      .where(eq(parties.legalEntityId, legalEntityId))
      .limit(1);
    return row?.legalName;
  }

  // Returns the given inventory items with what an invoice line snapshots and the class that taxes them
  findItems(ids: string[]): Promise<InvoiceItem[]> {
    return this.db
      .select({
        id: inventoryItems.id,
        name: inventoryItems.name,
        sku: inventoryItems.sku,
        commodityCode: inventoryItems.commodityCode,
        taxClassId: inventoryItems.taxClassId,
      })
      .from(inventoryItems)
      .where(inArray(inventoryItems.id, ids));
  }

  // Returns the symbols of the given units
  findUnits(ids: string[]): Promise<InvoiceUnit[]> {
    return this.db.select({ id: uom.id, symbol: uom.symbol }).from(uom).where(inArray(uom.id, ids));
  }
}
