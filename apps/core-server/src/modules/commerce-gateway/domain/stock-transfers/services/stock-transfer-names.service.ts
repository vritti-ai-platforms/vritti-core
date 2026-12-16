import { Injectable } from '@nestjs/common';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';
import type { StockTransferResponseDto } from '../dto/response/stock-transfer-response.dto';
import type { StockTransferTableRowResponseDto } from '../dto/response/stock-transfer-table-response.dto';

type Registration = { id: string; registrationNumber: string } | null;

// A transfer as commerce returns it: both sites, the supplier and purchasing organization by id
export type CommerceTransfer = Omit<
  StockTransferResponseDto,
  'supplier' | 'supplyingSite' | 'receivingSite' | 'purchasingOrganization'
> & {
  siteId: string;
  supplyingSiteId: string;
  purchasingOrganizationId: string;
  supplier: { id: string; name: string; code: string };
  supplyingRegistration: Registration;
  receivingRegistration: Registration;
};

export type CommerceTransferRow = Omit<StockTransferTableRowResponseDto, 'supplyingSite' | 'receivingSite'> & {
  supplyingSiteId: string;
  receivingSiteId: string;
};

export type TransferTaxContexts = { supplyingSite: SiteTaxContext; receivingSite: SiteTaxContext };

// Names what commerce returns of a stock transfer — its sites, tax registration numbers and purchasing organization — for every workspace
// that reads transfers, and reads both sites' tax context for the actions that need it
@Injectable()
export class StockTransferNamesService {
  constructor(
    private readonly ownerNames: OwnerNameService,
    private readonly siteTaxContext: SiteTaxContextService,
  ) {}

  // Names a transfer's two sites with the tax registration numbers taken on request, its supplier and its purchasing organization
  async nameTransfer(orgId: string, transfer: CommerceTransfer): Promise<StockTransferResponseDto> {
    const [[named], purchasingOrganization] = await Promise.all([
      this.withSites(orgId, [{ ...transfer, receivingSiteId: transfer.siteId }]),
      this.ownerNames.requirePurchasingOrgRef(orgId, transfer.purchasingOrganizationId),
    ]);
    return {
      id: named.id,
      transferNumber: named.transferNumber,
      status: named.status,
      supplier: { id: named.supplier.id, name: named.supplier.name },
      supplyingSite: {
        ...named.supplyingSite,
        registrationNumber: transfer.supplyingRegistration?.registrationNumber ?? null,
      },
      receivingSite: {
        ...named.receivingSite,
        registrationNumber: transfer.receivingRegistration?.registrationNumber ?? null,
      },
      purchasingOrganization,
      intercompany: named.intercompany,
      notes: named.notes,
      cancelReason: named.cancelReason,
      itemCount: named.itemCount,
      progress: named.progress,
      requestedAt: named.requestedAt,
      completedAt: named.completedAt,
      cancelledAt: named.cancelledAt,
      createdAt: named.createdAt,
      updatedAt: named.updatedAt,
    };
  }

  // Names the two sites of each row of a transfers table page
  async nameRows(orgId: string, rows: CommerceTransferRow[]): Promise<StockTransferTableRowResponseDto[]> {
    const named = await this.withSites(orgId, rows);
    return named.map((row) => ({
      id: row.id,
      transferNumber: row.transferNumber,
      status: row.status,
      supplier: row.supplier,
      supplyingSite: row.supplyingSite,
      receivingSite: row.receivingSite,
      itemCount: row.itemCount,
      requestedAt: row.requestedAt,
      progress: row.progress,
      createdAt: row.createdAt,
    }));
  }

  // Reads the tax context of a transfer's supplying and receiving sites
  async findTaxContexts(
    orgId: string,
    transfer: Pick<CommerceTransfer, 'siteId' | 'supplyingSiteId'>,
  ): Promise<TransferTaxContexts> {
    const contexts = await this.siteTaxContext.require(orgId, [transfer.supplyingSiteId, transfer.siteId]);
    return {
      supplyingSite: this.contextOf(contexts, transfer.supplyingSiteId),
      receivingSite: this.contextOf(contexts, transfer.siteId),
    };
  }

  // Adds each row's supplying and receiving sites with their id, name and code
  async withSites<T extends { supplyingSiteId: string; receivingSiteId: string }>(orgId: string, rows: T[]) {
    const withSupplying = await this.ownerNames.withSiteRefs(orgId, rows, 'supplyingSiteId', 'supplyingSite');
    return this.ownerNames.withSiteRefs(orgId, withSupplying, 'receivingSiteId', 'receivingSite');
  }

  // Picks one site's context out of those read
  private contextOf(contexts: Map<string, SiteTaxContext>, siteId: string): SiteTaxContext {
    const context = contexts.get(siteId);
    if (!context) throw new Error(`Tax context of site ${siteId} was not read.`);
    return context;
  }
}
