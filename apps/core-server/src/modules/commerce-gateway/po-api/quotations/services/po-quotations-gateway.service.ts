import type { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import type { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import type { PostSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/post-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { CreatedSupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/created-supplier-quotation-response.dto';
import type {
  QuotationPostingOptionsResponseDto,
  QuotationPostingSiteResponseDto,
} from '@commerce/supplier-quotations/dto/response/quotation-posting-options-response.dto';
import type { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import type { SupplierQuotationPostingChangeResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-posting-change-response.dto';
import type { SupplierQuotationPostingChangeTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-posting-change-table-response.dto';
import type {
  QuotationLineProblemResponseDto,
  SupplierQuotationDetailResponseDto,
  SupplierQuotationItemResponseDto,
  SupplierQuotationResponseDto,
} from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
import type { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import _ from '@vritti/api-sdk/lodash';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type CommerceQuotationDetail = Omit<SupplierQuotationDetailResponseDto, 'postedSites' | 'items'> & {
  postedSites: { siteId: string }[];
  items: (Omit<SupplierQuotationItemResponseDto, 'problems'> & {
    problems: (Omit<QuotationLineProblemResponseDto, 'sites'> & { siteIds: string[] })[];
  })[];
};

@Injectable()
export class PoQuotationsGatewayService {
  private readonly logger = new Logger(PoQuotationsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Records a draft quotation of the purchasing organization
  create(dto: CreateSupplierQuotationDto): Promise<CreateResponseDto<CreatedSupplierQuotationResponseDto>> {
    this.logger.log(`po.quotations.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'po.quotations.create', dto);
  }

  // Adds a line to a draft quotation
  addItem(quotationId: string, dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.add — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.quotations.items.add', { ...dto, quotationId });
  }

  // Updates a quotation's header
  update(id: string, dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.update — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.update', { ...dto, id });
  }

  // Updates a line of a draft quotation
  updateItem(quotationId: string, id: string, dto: SupplierQuotationItemFieldsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.update — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.items.update', { ...dto, quotationId, id });
  }

  // Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site
  post(quotationId: string, dto: PostSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.post — quotationId: ${quotationId}, sites: ${dto.siteIds?.length ?? 0}`);
    return this.nats.send('commerce', 'po.quotations.post', { quotationId, siteIds: dto.siteIds });
  }

  // Returns a quotation with its lines and the names of the sites it's posted to
  async findById(id: string, orgId: string): Promise<SupplierQuotationDetailResponseDto> {
    this.logger.log(`po.quotations.findById — id: ${id}`);
    const quotation = await this.nats.send<CommerceQuotationDetail>('commerce', 'po.quotations.findById', { id });
    const problemSiteIds = quotation.items.flatMap((item) => item.problems.flatMap((problem) => problem.siteIds));
    const [postedSites, problemSites] = await Promise.all([
      this.ownerNames.withSiteNames(orgId, quotation.postedSites),
      this.ownerNames.withSiteNames(
        orgId,
        [...new Set(problemSiteIds)].map((siteId) => ({ siteId })),
      ),
    ]);
    const problemSiteOf = new Map(problemSites.map((site) => [site.siteId, site]));
    return {
      ...quotation,
      postedSites,
      items: quotation.items.map((item) => ({
        ...item,
        problems: item.problems.map(({ siteIds, ...problem }) => ({
          ...problem,
          sites: siteIds.flatMap((siteId) => {
            const site = problemSiteOf.get(siteId);
            return site ? [site] : [];
          }),
        })),
      })),
    };
  }

  // Returns the purchasing organization's quotations from every supplier, with server-stored table state
  async findForTable(userId: string): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log('po.quotations.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-quotations');
    const { result, count } = await this.nats.send<{ result: SupplierQuotationResponseDto[]; count: number }>(
      'commerce',
      'po.quotations.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns what a quotation's posting wrote, created or changed, with server-stored table state and the sites by name
  async findPostingChangesTable(
    id: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierQuotationPostingChangeTableResponseDto> {
    this.logger.log(`po.quotations.postingChanges.table — quotationId: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-quotation-${id}-posting-changes`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierQuotationPostingChangeResponseDto, 'siteName'>[];
      count: number;
    }>('commerce', 'po.quotations.postingChanges.table', { quotationId: id, ...state });
    return { result: await this.ownerNames.withOptionalSiteNames(orgId, result), count, state, activeViewId };
  }

  // Counts a quotation's lines and its posting's changes
  findCounts(id: string): Promise<SupplierQuotationCountsResponseDto> {
    this.logger.log(`po.quotations.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.findCounts', { id });
  }

  // Returns whether the quotation can be posted to every site and to each of its sites, the sites by name
  async findPostingOptions(id: string, orgId: string): Promise<QuotationPostingOptionsResponseDto> {
    this.logger.log(`po.quotations.findPostingOptions — id: ${id}`);
    const options = await this.nats.send<
      Omit<QuotationPostingOptionsResponseDto, 'sites'> & {
        sites: Omit<QuotationPostingSiteResponseDto, 'siteName'>[];
      }
    >('commerce', 'po.quotations.findPostingOptions', { id });
    const sites = await this.ownerNames.withSiteNames(orgId, options.sites);
    return { ...options, sites: _.sortBy(sites, (site) => site.siteName) };
  }

  // Deletes a quotation, removing its posting and prices first
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.delete', { id });
  }

  // Removes a line from a draft quotation
  removeItem(quotationId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.items.delete', { quotationId, id });
  }

  // Removes the quotation's posting with its prices
  removePosting(quotationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.postings.delete — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.quotations.postings.delete', { quotationId });
  }
}
