import type { CreateCatalogDto, UpdateCatalogDto } from '@commerce/catalogs/dto/request/catalog.dto';
import type {
  AddCatalogListingsDto,
  BulkRemoveCatalogListingsDto,
  SetCatalogListingDeliveringSiteDto,
} from '@commerce/catalogs/dto/request/catalog-listing.dto';
import type {
  CreateCatalogPriceRecordDto,
  UpdateCatalogPriceRecordDto,
} from '@commerce/catalogs/dto/request/catalog-price-record.dto';
import type { AddPriceListMemberDto } from '@commerce/catalogs/dto/request/price-list-member.dto';
import type { CatalogCreateResponseDto } from '@commerce/catalogs/dto/response/catalog-create-response.dto';
import type { CatalogListingResponseDto } from '@commerce/catalogs/dto/response/catalog-listing-response.dto';
import type { CatalogListingTableResponseDto } from '@commerce/catalogs/dto/response/catalog-listing-table-response.dto';
import type { CatalogPriceRecordResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-response.dto';
import type { CatalogPriceRecordTableResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-table-response.dto';
import type { CatalogResponseDto } from '@commerce/catalogs/dto/response/catalog-response.dto';
import type { CatalogTableResponseDto } from '@commerce/catalogs/dto/response/catalog-table-response.dto';
import type { PriceListMemberResponseDto } from '@commerce/catalogs/dto/response/price-list-member-response.dto';
import type { PriceListMemberTableResponseDto } from '@commerce/catalogs/dto/response/price-list-member-table-response.dto';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type CatalogRow = Omit<CatalogResponseDto, 'distributionChannelName'>;
type ListingRow = Omit<CatalogListingResponseDto, 'deliveringSiteName'>;
type PriceRecordRow = Omit<CatalogPriceRecordResponseDto, 'siteName'>;
type MemberRow = Omit<PriceListMemberResponseDto, 'siteName'>;

// The catalog a sales organization sells from through each of its channels: what it lists, and the price records its
// pricing scheme reads. Every call runs in the sales-organization workspace
@Injectable()
export class SoCatalogsGatewayService {
  private readonly logger = new Logger(SoCatalogsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly salesOrganizations: SalesOrganizationDomainService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Creates the catalog of one of the sales organization's channels
  async create(
    salesOrganizationId: string,
    dto: CreateCatalogDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    if (!channels.some((channel) => channel.distributionChannelId === dto.distributionChannelId)) {
      throw new BadRequestException({
        label: 'Channel Not Sold Through',
        detail: 'Pick a channel this sales organization sells through.',
        errors: [{ field: 'distributionChannelId', message: 'Not a channel of this sales organization' }],
      });
    }
    this.logger.log(`so.catalogs.create — channel: ${dto.distributionChannelId}`);
    return this.nats.send('commerce', 'so.catalogs.create', dto);
  }

  // Lists the given variants in a catalog
  addListings(catalogId: string, dto: AddCatalogListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.add — catalog: ${catalogId}, variants: ${dto.offeringVariantIds.length}`);
    return this.nats.send('commerce', 'so.catalogs.listings.add', { catalogId, ...dto });
  }

  // Lists every active variant of a category in a catalog
  addCategoryListings(catalogId: string, categoryId: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.addCategory — catalog: ${catalogId}, category: ${categoryId}`);
    return this.nats.send('commerce', 'so.catalogs.listings.addCategory', { catalogId, categoryId });
  }

  // Lists every active variant of the organization in a catalog
  addAllListings(catalogId: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.addAll — catalog: ${catalogId}`);
    return this.nats.send('commerce', 'so.catalogs.listings.addAll', { catalogId });
  }

  // Adds a price record to a catalog
  createPriceRecord(
    catalogId: string,
    dto: CreateCatalogPriceRecordDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    this.logger.log(`so.catalogs.priceRecords.create — catalog: ${catalogId}, element: ${dto.priceElementId}`);
    return this.nats.send('commerce', 'so.catalogs.priceRecords.create', { catalogId, ...dto });
  }

  // Puts a customer or a delivering site in a price list of a catalog
  addPriceListMember(
    catalogId: string,
    dto: AddPriceListMemberDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    this.logger.log(`so.catalogs.priceListMembers.add — catalog: ${catalogId}, price list: ${dto.priceListId}`);
    return this.nats.send('commerce', 'so.catalogs.priceListMembers.add', { catalogId, ...dto });
  }

  // Updates a catalog
  update(id: string, dto: UpdateCatalogDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.update — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.update', { id, ...dto });
  }

  // Updates a price record's value and period
  updatePriceRecord(id: string, dto: UpdateCatalogPriceRecordDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.priceRecords.update — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.priceRecords.update', { id, ...dto });
  }

  // Opens or closes a catalog for selling
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'so.catalogs.setActive', { id, isActive });
  }

  // Opens or closes one listing for selling
  setListingActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'so.catalogs.listings.setActive', { id, isActive });
  }

  // Sets or clears the site a listing ships from by default
  setListingDeliveringSite(id: string, dto: SetCatalogListingDeliveringSiteDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.setDeliveringSite — id: ${id}, site: ${dto.deliveringSiteId}`);
    return this.nats.send('commerce', 'so.catalogs.listings.setDeliveringSite', { id, ...dto });
  }

  // Returns a catalog with the name of its channel
  async findById(salesOrganizationId: string, id: string): Promise<CatalogResponseDto> {
    this.logger.log(`so.catalogs.findById — id: ${id}`);
    const catalog = await this.nats.send<CatalogRow>('commerce', 'so.catalogs.findById', { id });
    const [named] = await this.withChannelNames(salesOrganizationId, [catalog]);
    return named;
  }

  // Returns a price record with the name of its site
  async findPriceRecordById(orgId: string, id: string): Promise<CatalogPriceRecordResponseDto> {
    this.logger.log(`so.catalogs.priceRecords.findById — id: ${id}`);
    const record = await this.nats.send<PriceRecordRow>('commerce', 'so.catalogs.priceRecords.findById', { id });
    const [named] = await this.ownerNames.withOptionalSiteNames(orgId, [record]);
    return named;
  }

  // Returns the sales organization's catalogs, merged with the caller's saved view state
  async findForTable(salesOrganizationId: string, userId: string): Promise<CatalogTableResponseDto> {
    this.logger.log('so.catalogs.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-so-catalogs');
    const { result, count } = await this.nats.send<{ result: CatalogRow[]; count: number }>(
      'commerce',
      'so.catalogs.table',
      state,
    );
    return { result: await this.withChannelNames(salesOrganizationId, result), count, state, activeViewId };
  }

  // Returns a catalog's listings with the name of each delivering site
  async findListingsForTable(
    orgId: string,
    userId: string,
    catalogId: string,
  ): Promise<CatalogListingTableResponseDto> {
    this.logger.log(`so.catalogs.listings.table — catalog: ${catalogId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-so-catalog-listings');
    const { result, count } = await this.nats.send<{ result: ListingRow[]; count: number }>(
      'commerce',
      'so.catalogs.listings.table',
      { catalogId, ...state },
    );
    const named = await this.ownerNames.withOptionalSiteNames(
      orgId,
      result.map((row) => ({ ...row, siteId: row.deliveringSiteId })),
    );
    return {
      result: named.map(({ siteId: _siteId, siteCode: _siteCode, siteName, ...row }) => ({
        ...row,
        deliveringSiteName: siteName,
      })),
      count,
      state,
      activeViewId,
    };
  }

  // Returns a catalog's price records with the name of each site
  async findPriceRecordsForTable(
    orgId: string,
    userId: string,
    catalogId: string,
  ): Promise<CatalogPriceRecordTableResponseDto> {
    this.logger.log(`so.catalogs.priceRecords.table — catalog: ${catalogId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-so-catalog-price-records',
    );
    const { result, count } = await this.nats.send<{ result: PriceRecordRow[]; count: number }>(
      'commerce',
      'so.catalogs.priceRecords.table',
      { catalogId, ...state },
    );
    return { result: await this.ownerNames.withOptionalSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns a catalog's price list members with the name of each site
  async findPriceListMembersForTable(
    orgId: string,
    userId: string,
    catalogId: string,
  ): Promise<PriceListMemberTableResponseDto> {
    this.logger.log(`so.catalogs.priceListMembers.table — catalog: ${catalogId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-so-catalog-price-list-members',
    );
    const { result, count } = await this.nats.send<{ result: MemberRow[]; count: number }>(
      'commerce',
      'so.catalogs.priceListMembers.table',
      { catalogId, ...state },
    );
    return { result: await this.ownerNames.withOptionalSiteNames(orgId, result), count, state, activeViewId };
  }

  // Deletes a catalog with its listings, price records and price list members
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.delete — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.delete', { id });
  }

  // Removes one listing from its catalog
  deleteListing(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.delete — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.listings.delete', { id });
  }

  // Removes several listings from a catalog
  bulkRemoveListings(catalogId: string, dto: BulkRemoveCatalogListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.bulkRemove — catalog: ${catalogId}, listings: ${dto.ids.length}`);
    return this.nats.send('commerce', 'so.catalogs.listings.bulkRemove', { catalogId, ...dto });
  }

  // Deletes a price record
  deletePriceRecord(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.priceRecords.delete — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.priceRecords.delete', { id });
  }

  // Takes a customer or a site out of a price list
  removePriceListMember(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.priceListMembers.remove — id: ${id}`);
    return this.nats.send('commerce', 'so.catalogs.priceListMembers.remove', { id });
  }

  // Fills each catalog with the name of the channel it sells through
  private async withChannelNames(salesOrganizationId: string, catalogs: CatalogRow[]): Promise<CatalogResponseDto[]> {
    if (catalogs.length === 0) return [];
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    const nameOf = new Map(channels.map((channel) => [channel.distributionChannelId, channel.channelName]));
    return catalogs.map((catalog) => {
      const distributionChannelName = nameOf.get(catalog.distributionChannelId);
      // A channel switched off for the sales organization after its catalog was made still names the catalog
      if (distributionChannelName === undefined) {
        throw new BadRequestException({
          label: 'Channel No Longer Sold Through',
          detail: `Catalog "${catalog.name}" belongs to a channel this sales organization no longer sells through.`,
        });
      }
      return { ...catalog, distributionChannelName };
    });
  }
}
