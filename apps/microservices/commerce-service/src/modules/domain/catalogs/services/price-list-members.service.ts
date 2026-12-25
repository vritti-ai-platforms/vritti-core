import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { parties, priceListMembers, priceLists } from '@/db/schema';
import { PriceListMemberDto } from '../dto/entity/price-list-member.dto';
import type { AddPriceListMemberDto } from '../dto/request/add-price-list-member.dto';
import { PriceListMembersDomainRepository } from '../repositories/price-list-members.repository';
import { CatalogsDomainService } from './catalogs.service';

@Injectable()
export class PriceListMembersDomainService {
  private readonly logger = new Logger(PriceListMembersDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    priceListId: { column: priceListMembers.priceListId, type: 'string' },
    priceListName: { column: priceLists.name, type: 'string' },
    partyName: { column: parties.displayName, type: 'string' },
    siteId: { column: priceListMembers.siteId, type: 'string' },
  };

  constructor(
    private readonly repository: PriceListMembersDomainRepository,
    private readonly catalogs: CatalogsDomainService,
  ) {}

  // Puts one customer or one delivering site in a price list of a catalog; each has one price list per catalog
  async add(data: AddPriceListMemberDto, deliveringSiteIds: string[]): Promise<CreateResponseDto<{ id: string }>> {
    const catalog = await this.catalogs.requireCatalog(data.catalogId);
    const member = PriceListMembersDomainService.memberOf(data);
    if ('siteId' in member && !deliveringSiteIds.includes(member.siteId)) {
      throw new BadRequestException({
        label: 'Not A Delivering Site',
        detail: 'Pick one of the sites that deliver for this sales organization.',
        errors: [{ field: 'siteId', message: 'Not a delivering site of this sales organization' }],
      });
    }
    if (!(await this.repository.refsExist(data.priceListId, data.partyId))) {
      throw new NotFoundException('The price list or customer no longer exists.');
    }
    if (await this.repository.findMembership(catalog.id, member)) {
      throw new ConflictException({
        label: 'Already In A Price List',
        detail: 'It already has a price list in this catalog. Remove that one first.',
      });
    }

    const entity = await this.repository.create({
      salesOrganizationId: catalog.salesOrganizationId,
      catalogId: catalog.id,
      priceListId: data.priceListId,
      ...member,
    });
    this.logger.log(`Added price list member ${entity.id} to catalog ${catalog.id}`);
    return { success: true, message: 'Added to the price list.', data: { id: entity.id } };
  }

  // Returns one page of a catalog's price list members for the data table
  async findForTable(catalogId: string, state: TableState): Promise<{ result: PriceListMemberDto[]; count: number }> {
    await this.catalogs.requireCatalog(catalogId);
    const filterWhere = FilterProcessor.buildWhere(state.filters, PriceListMembersDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PriceListMembersDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PriceListMembersDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(eq(priceListMembers.catalogId, catalogId), filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(priceLists.name), asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map((row) => PriceListMemberDto.from(row)), count };
  }

  async remove(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Price list member not found.');
    await this.repository.delete(id);
    this.logger.log(`Removed price list member ${id}`);
    return { success: true, message: 'Removed from the price list.' };
  }

  private static memberOf(data: { partyId?: string; siteId?: string }): { partyId: string } | { siteId: string } {
    if (data.partyId && !data.siteId) return { partyId: data.partyId };
    if (data.siteId && !data.partyId) return { siteId: data.siteId };
    throw new BadRequestException({
      label: 'One Member',
      detail: 'Pick one customer or one site.',
    });
  }
}
