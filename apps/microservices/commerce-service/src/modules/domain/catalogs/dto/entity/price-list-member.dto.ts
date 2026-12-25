import type { PriceListMember } from '@/db/schema';

export type PriceListMemberRow = PriceListMember & { priceListName: string; partyName: string | null };

export class PriceListMemberDto {
  id: string;
  catalogId: string;
  priceListId: string;
  priceListName: string;
  partyId: string | null;
  partyName: string | null;
  siteId: string | null;

  static from(row: PriceListMemberRow): PriceListMemberDto {
    const dto = new PriceListMemberDto();
    dto.id = row.id;
    dto.catalogId = row.catalogId;
    dto.priceListId = row.priceListId;
    dto.priceListName = row.priceListName;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.siteId = row.siteId;
    return dto;
  }
}
