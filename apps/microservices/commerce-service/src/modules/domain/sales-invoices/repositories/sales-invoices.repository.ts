import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, desc, eq, getColumns, inArray, isNotNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  inventoryItems,
  parties,
  partyTaxRegistrations,
  paymentTerms,
  type SalesInvoice,
  SalesInvoiceDocumentTypeValues,
  salesInvoicePayments,
  salesInvoices,
  type TaxRegistrationScheme,
  taxJurisdictions,
  uom,
} from '@/db/schema';
import type { SalesInvoiceRow } from '../dto/entity/sales-invoice.dto';
import type {
  SalesInvoiceDetailRow,
  SalesInvoicePlaceOfSupply,
  SalesInvoiceRef,
} from '../dto/entity/sales-invoice-detail.dto';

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
  SalesInvoice,
  'id' | 'invoiceNumber' | 'invoiceDate' | 'sourceType' | 'sourceId' | 'currencyCode' | 'totalAmount' | 'createdAt'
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
const creditNotes = alias(salesInvoices, 'credit_notes');
const correctedInvoices = alias(salesInvoices, 'corrected_invoices');

// What the credit notes correcting the outer invoice take back, 0 without any
function creditedAmountSql(invoiceId: SQL | typeof salesInvoices.id): SQL<bigint> {
  return sql<bigint>`coalesce((${qb
    .select({ total: sql`sum(${creditNotes.totalAmount})` })
    .from(creditNotes)
    .where(eq(creditNotes.correctsInvoiceId, invoiceId))}), 0)`.mapWith(BigInt);
}

// What was paid against the outer invoice, 0 before any payment
function paidAmountSql(invoiceId: SQL | typeof salesInvoices.id): SQL<bigint> {
  return sql<bigint>`coalesce((${qb
    .select({ total: sql`sum(${salesInvoicePayments.amount})` })
    .from(salesInvoicePayments)
    .where(eq(salesInvoicePayments.salesInvoiceId, invoiceId))}), 0)`.mapWith(BigInt);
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

@Injectable()
export class SalesInvoicesDomainRepository extends PrimaryBaseRepository<typeof salesInvoices> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesInvoices);
  }

  // Loads an invoice with the jurisdiction its place of supply names, the name of its payment term and, on a credit
  // note, the invoice it corrects
  findDetailById(id: string): Promise<SalesInvoiceDetailRow | undefined> {
    return this.findById<SalesInvoiceDetailRow>(id, {
      select: {
        ...getColumns(salesInvoices),
        placeOfSupply: sql<SalesInvoicePlaceOfSupply | null>`case when ${taxJurisdictions.id} is null then null
          else json_build_object('id', ${taxJurisdictions.id}, 'name', ${taxJurisdictions.name}, 'regionCode', ${taxJurisdictions.regionCode}) end`,
        paymentTermName: paymentTerms.name,
        correctsInvoice: sql<SalesInvoiceRef | null>`case when ${correctedInvoices.id} is null then null
          else json_build_object('id', ${correctedInvoices.id}, 'invoiceNumber', ${correctedInvoices.invoiceNumber}, 'invoiceDate', ${correctedInvoices.invoiceDate}) end`,
      },
      joins: [
        {
          table: taxJurisdictions,
          on: eq(taxJurisdictions.id, salesInvoices.placeOfSupplyJurisdictionId),
          type: 'left',
        },
        { table: paymentTerms, on: eq(paymentTerms.id, salesInvoices.paymentTermId), type: 'left' },
        { table: correctedInvoices, on: eq(correctedInvoices.id, salesInvoices.correctsInvoiceId), type: 'left' },
      ],
    });
  }

  // Returns what an invoice is owed, what credit notes took back of it and what was paid
  async findBalance(id: string): Promise<InvoiceBalance> {
    const [row] = await this.db
      .select({
        totalAmount: salesInvoices.totalAmount,
        creditedAmount: creditedAmountSql(salesInvoices.id),
        paidAmount: paidAmountSql(salesInvoices.id),
      })
      .from(salesInvoices)
      .where(eq(salesInvoices.id, id));
    return row;
  }

  // Returns the credit notes correcting an invoice, newest first
  findCreditNotes(invoiceId: string): Promise<CreditNoteRow[]> {
    return this.findAllWithSelect<CreditNoteRow>({
      select: {
        id: salesInvoices.id,
        invoiceNumber: salesInvoices.invoiceNumber,
        invoiceDate: salesInvoices.invoiceDate,
        sourceType: salesInvoices.sourceType,
        sourceId: salesInvoices.sourceId,
        currencyCode: salesInvoices.currencyCode,
        totalAmount: salesInvoices.totalAmount,
        createdAt: salesInvoices.createdAt,
      },
      where: eq(salesInvoices.correctsInvoiceId, invoiceId),
      orderBy: [desc(salesInvoices.invoiceDate), desc(salesInvoices.invoiceNumber)],
    });
  }

  // Totals, per pair of legal entities and currency, what the invoices owed between them come to and what credit notes
  // and payments took off them
  findIntercompanyBalances(): Promise<IntercompanyBalanceRow[]> {
    const credited = creditedAmountSql(salesInvoices.id);
    const paid = paidAmountSql(salesInvoices.id);
    return this.db
      .select({
        sellerLegalEntityId: salesInvoices.legalEntityId,
        buyerLegalEntityId: salesInvoices.buyerLegalEntityId,
        currencyCode: salesInvoices.currencyCode,
        openInvoiceCount:
          sql<number>`count(*) filter (where ${salesInvoices.totalAmount} > ${credited} + ${paid})`.mapWith(Number),
        invoicedAmount: sql<bigint>`sum(${salesInvoices.totalAmount})`.mapWith(BigInt),
        creditedAmount: sql<bigint>`sum(${credited})`.mapWith(BigInt),
        paidAmount: sql<bigint>`sum(${paid})`.mapWith(BigInt),
      })
      .from(salesInvoices)
      .where(
        and(
          eq(salesInvoices.documentType, SalesInvoiceDocumentTypeValues.INVOICE),
          isNotNull(salesInvoices.paymentStatus),
        ),
      )
      .groupBy(salesInvoices.legalEntityId, salesInvoices.buyerLegalEntityId, salesInvoices.currencyCode)
      .orderBy(salesInvoices.legalEntityId, salesInvoices.buyerLegalEntityId, salesInvoices.currencyCode);
  }

  // Returns one page of invoices matching an already-built where clause
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SalesInvoiceRow[]; count: number }> {
    return this.findAllAndCount<SalesInvoiceRow>({
      select: {
        id: salesInvoices.id,
        legalEntityId: salesInvoices.legalEntityId,
        siteId: salesInvoices.siteId,
        buyerLegalEntityId: salesInvoices.buyerLegalEntityId,
        buyerSiteId: salesInvoices.buyerSiteId,
        correctsInvoiceId: salesInvoices.correctsInvoiceId,
        documentType: salesInvoices.documentType,
        sourceType: salesInvoices.sourceType,
        sourceId: salesInvoices.sourceId,
        invoiceNumber: salesInvoices.invoiceNumber,
        invoiceDate: salesInvoices.invoiceDate,
        dueDate: salesInvoices.dueDate,
        paymentStatus: salesInvoices.paymentStatus,
        eInvoiceRequired: salesInvoices.eInvoiceRequired,
        eInvoiceReference: salesInvoices.eInvoiceReference,
        sellerRegistrationNumber: salesInvoices.sellerRegistrationNumber,
        buyerRegistrationNumber: salesInvoices.buyerRegistrationNumber,
        currencyCode: salesInvoices.currencyCode,
        subtotal: salesInvoices.subtotal,
        taxAmount: salesInvoices.taxAmount,
        totalAmount: salesInvoices.totalAmount,
        createdAt: salesInvoices.createdAt,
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
