import type { CatalogDto } from '@domain/catalogs/dto/entity/catalog.dto';
import type { CatalogListingDto } from '@domain/catalogs/dto/entity/catalog-listing.dto';
import type { CatalogPriceRecordDto } from '@domain/catalogs/dto/entity/catalog-price-record.dto';
import type { PriceListMemberDto } from '@domain/catalogs/dto/entity/price-list-member.dto';
import {
  AddAllCatalogListingsDto,
  AddCatalogCategoryListingsDto,
  AddCatalogListingsDto,
} from '@domain/catalogs/dto/request/add-catalog-listings.dto';
import { AddPriceListMemberDto } from '@domain/catalogs/dto/request/add-price-list-member.dto';
import {
  CreateCatalogPriceRecordDto,
  UpdateCatalogPriceRecordDto,
} from '@domain/catalogs/dto/request/catalog-price-record.dto';
import { CreateCatalogDto } from '@domain/catalogs/dto/request/create-catalog.dto';
import { SetCatalogActiveDto } from '@domain/catalogs/dto/request/set-catalog-active.dto';
import { UpdateCatalogDto } from '@domain/catalogs/dto/request/update-catalog.dto';
import {
  BulkRemoveCatalogListingsDto,
  SetCatalogListingActiveDto,
  SetCatalogListingDeliveringSiteDto,
} from '@domain/catalogs/dto/request/update-catalog-listing.dto';
import { CatalogListingsDomainService } from '@domain/catalogs/services/catalog-listings.service';
import { CatalogPriceRecordsDomainService } from '@domain/catalogs/services/catalog-price-records.service';
import { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import { PriceListMembersDomainService } from '@domain/catalogs/services/price-list-members.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcSalesOrgId, RpcSiteContexts } from '@vritti/platform/tenancy/nats';

const siteIdsOf = (sites: NatsSiteContext[]) => sites.map((site) => site.siteId);

@Controller()
export class SoCatalogsController {
  private readonly logger = new Logger(SoCatalogsController.name);

  constructor(
    private readonly catalogs: CatalogsDomainService,
    private readonly listings: CatalogListingsDomainService,
    private readonly priceRecords: CatalogPriceRecordsDomainService,
    private readonly priceListMembers: PriceListMembersDomainService,
  ) {}

  @MessagePattern({ cmd: 'so.catalogs.create' })
  create(
    @Payload() dto: CreateCatalogDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`so.catalogs.create — channel: ${dto.distributionChannelId}`);
    return this.catalogs.create(salesOrgId, currencyCode, dto);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.add' })
  addListings(@Payload() dto: AddCatalogListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.add — catalog: ${dto.catalogId}, variants: ${dto.offeringVariantIds.length}`);
    return this.listings.addVariants(dto);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.addCategory' })
  addCategoryListings(@Payload() dto: AddCatalogCategoryListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.addCategory — catalog: ${dto.catalogId}, category: ${dto.categoryId}`);
    return this.listings.addCategory(dto.catalogId, dto.categoryId);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.addAll' })
  addAllListings(@Payload() dto: AddAllCatalogListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.addAll — catalog: ${dto.catalogId}`);
    return this.listings.addAll(dto.catalogId);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceRecords.create' })
  createPriceRecord(
    @Payload() dto: CreateCatalogPriceRecordDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`so.catalogs.priceRecords.create — catalog: ${dto.catalogId}, element: ${dto.priceElementId}`);
    return this.priceRecords.create(dto, siteIdsOf(sites));
  }

  @MessagePattern({ cmd: 'so.catalogs.priceListMembers.add' })
  addPriceListMember(
    @Payload() dto: AddPriceListMemberDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`so.catalogs.priceListMembers.add — catalog: ${dto.catalogId}, price list: ${dto.priceListId}`);
    return this.priceListMembers.add(dto, siteIdsOf(sites));
  }

  @MessagePattern({ cmd: 'so.catalogs.update' })
  update(@Payload() dto: UpdateCatalogDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`so.catalogs.update — id: ${id}`);
    return this.catalogs.update(id, payload);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceRecords.update' })
  updatePriceRecord(@Payload() dto: UpdateCatalogPriceRecordDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`so.catalogs.priceRecords.update — id: ${id}`);
    return this.priceRecords.update(id, payload);
  }

  @MessagePattern({ cmd: 'so.catalogs.setActive' })
  setActive(@Payload() dto: SetCatalogActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.catalogs.setActive(dto.id, dto.isActive);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.setActive' })
  setListingActive(@Payload() dto: SetCatalogListingActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.listings.setActive(dto.id, dto.isActive);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.setDeliveringSite' })
  setListingDeliveringSite(
    @Payload() dto: SetCatalogListingDeliveringSiteDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.setDeliveringSite — id: ${dto.id}, site: ${dto.deliveringSiteId}`);
    return this.listings.setDeliveringSite(dto.id, dto.deliveringSiteId, siteIdsOf(sites));
  }

  @MessagePattern({ cmd: 'so.catalogs.findById' })
  findById(@Payload() data: { id: string }): Promise<CatalogDto> {
    this.logger.log(`so.catalogs.findById — id: ${data.id}`);
    return this.catalogs.findById(data.id);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceRecords.findById' })
  findPriceRecordById(@Payload() data: { id: string }): Promise<CatalogPriceRecordDto> {
    this.logger.log(`so.catalogs.priceRecords.findById — id: ${data.id}`);
    return this.priceRecords.findById(data.id);
  }

  @MessagePattern({ cmd: 'so.catalogs.table' })
  table(@Payload() state: TableState): Promise<{ result: CatalogDto[]; count: number }> {
    this.logger.log('so.catalogs.table');
    return this.catalogs.findForTable(state);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.table' })
  listingsTable(
    @Payload() data: { catalogId: string } & TableState,
  ): Promise<{ result: CatalogListingDto[]; count: number }> {
    const { catalogId, ...state } = data;
    this.logger.log(`so.catalogs.listings.table — catalog: ${catalogId}`);
    return this.listings.findForTable(catalogId, state as TableState);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceRecords.table' })
  priceRecordsTable(
    @Payload() data: { catalogId: string } & TableState,
  ): Promise<{ result: CatalogPriceRecordDto[]; count: number }> {
    const { catalogId, ...state } = data;
    this.logger.log(`so.catalogs.priceRecords.table — catalog: ${catalogId}`);
    return this.priceRecords.findForTable(catalogId, state as TableState);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceListMembers.table' })
  priceListMembersTable(
    @Payload() data: { catalogId: string } & TableState,
  ): Promise<{ result: PriceListMemberDto[]; count: number }> {
    const { catalogId, ...state } = data;
    this.logger.log(`so.catalogs.priceListMembers.table — catalog: ${catalogId}`);
    return this.priceListMembers.findForTable(catalogId, state as TableState);
  }

  @MessagePattern({ cmd: 'so.catalogs.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.delete — id: ${data.id}`);
    return this.catalogs.delete(data.id);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.delete' })
  deleteListing(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.delete — id: ${data.id}`);
    return this.listings.delete(data.id);
  }

  @MessagePattern({ cmd: 'so.catalogs.listings.bulkRemove' })
  bulkRemoveListings(@Payload() dto: BulkRemoveCatalogListingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.listings.bulkRemove — catalog: ${dto.catalogId}, listings: ${dto.ids.length}`);
    return this.listings.bulkRemove(dto.catalogId, dto.ids);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceRecords.delete' })
  deletePriceRecord(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.priceRecords.delete — id: ${data.id}`);
    return this.priceRecords.delete(data.id);
  }

  @MessagePattern({ cmd: 'so.catalogs.priceListMembers.remove' })
  removePriceListMember(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.catalogs.priceListMembers.remove — id: ${data.id}`);
    return this.priceListMembers.remove(data.id);
  }
}
