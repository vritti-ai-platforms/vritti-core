import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  inventoryItems,
  parties,
  partyTaxRegistrations,
  paymentTerms,
  salesInvoices,
  type TaxRegistrationScheme,
  taxJurisdictions,
  uom,
} from '@/db/schema';
import type { SalesInvoiceRow } from '../dto/entity/sales-invoice.dto';
import type { SalesInvoiceDetailRow, SalesInvoicePlaceOfSupply } from '../dto/entity/sales-invoice-detail.dto';

export interface InvoiceRegistration {
  id: string;
  partyLegalEntityId: string | null;
  partyLegalName: string | null;
  countryCode: string;
  jurisdictionId: string | null;
  registrationNumber: string;
  scheme: TaxRegistrationScheme;
  isActive: boolean;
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

  // Loads an invoice with the jurisdiction its place of supply names and the name of its payment term
  findDetailById(id: string): Promise<SalesInvoiceDetailRow | undefined> {
    return this.findById<SalesInvoiceDetailRow>(id, {
      select: {
        ...getColumns(salesInvoices),
        placeOfSupply: sql<SalesInvoicePlaceOfSupply | null>`case when ${taxJurisdictions.id} is null then null
          else json_build_object('id', ${taxJurisdictions.id}, 'name', ${taxJurisdictions.name}, 'regionCode', ${taxJurisdictions.regionCode}) end`,
        paymentTermName: paymentTerms.name,
      },
      joins: [
        {
          table: taxJurisdictions,
          on: eq(taxJurisdictions.id, salesInvoices.placeOfSupplyJurisdictionId),
          type: 'left',
        },
        { table: paymentTerms, on: eq(paymentTerms.id, salesInvoices.paymentTermId), type: 'left' },
      ],
    });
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
        siteId: salesInvoices.siteId,
        buyerSiteId: salesInvoices.buyerSiteId,
        documentType: salesInvoices.documentType,
        sourceType: salesInvoices.sourceType,
        sourceId: salesInvoices.sourceId,
        invoiceNumber: salesInvoices.invoiceNumber,
        invoiceDate: salesInvoices.invoiceDate,
        dueDate: salesInvoices.dueDate,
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
