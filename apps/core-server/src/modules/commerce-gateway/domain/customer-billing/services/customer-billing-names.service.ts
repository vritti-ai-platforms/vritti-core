import type { IntercompanyBalanceResponseDto } from '@commerce/customer-billing/dto/response/intercompany-balance-response.dto';
import { Injectable } from '@nestjs/common';
import { OwnerNameService, type SiteRef } from '@/owner-names/owner-name.service';

export type UnnamedIntercompanyBalance = Omit<
  IntercompanyBalanceResponseDto,
  'sellerLegalEntity' | 'buyerLegalEntity'
> & {
  sellerLegalEntityId: string;
  buyerLegalEntityId: string;
};

@Injectable()
export class CustomerBillingNamesService {
  constructor(private readonly ownerNames: OwnerNameService) {}

  // Replaces each row's seller and buyer site ids with the sites' id, name and code; a shop sale has no buyer site
  async withSites<T extends { siteId: string; buyerSiteId: string | null }>(
    orgId: string,
    rows: T[],
  ): Promise<(Omit<T, 'siteId' | 'buyerSiteId'> & { sellerSite: SiteRef; buyerSite: SiteRef | null })[]> {
    const withSeller = await this.ownerNames.withSiteRefs(orgId, rows, 'siteId', 'sellerSite');
    const withBoth = await this.ownerNames.withOptionalSiteRefsOf(orgId, withSeller, 'buyerSiteId', 'buyerSite');
    return withBoth.map(({ siteId: _siteId, buyerSiteId: _buyerSiteId, ...row }) => row);
  }

  // Replaces each balance's two legal entity ids with the legal entities' id and name
  async withLegalEntities(
    orgId: string,
    rows: UnnamedIntercompanyBalance[],
  ): Promise<IntercompanyBalanceResponseDto[]> {
    const sellers = await this.ownerNames.withLegalEntityNames(
      orgId,
      rows.map((row) => ({ legalEntityId: row.sellerLegalEntityId })),
    );
    const buyers = await this.ownerNames.withLegalEntityNames(
      orgId,
      rows.map((row) => ({ legalEntityId: row.buyerLegalEntityId })),
    );
    return rows.map(({ sellerLegalEntityId, buyerLegalEntityId, ...row }, index) => ({
      ...row,
      sellerLegalEntity: { id: sellerLegalEntityId, name: sellers[index].legalEntityName },
      buyerLegalEntity: { id: buyerLegalEntityId, name: buyers[index].legalEntityName },
    }));
  }
}
