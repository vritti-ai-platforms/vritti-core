import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import type { SupplierQuotationDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { SupplierQuotationCountsDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-counts.dto';
import type { SupplierQuotationPostingChangeDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-posting-change.dto';
import { AddSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { PostSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/post-supplier-quotation.dto';
import { RemoveSupplierQuotationPostingDto } from '@domain/supplier-quotations/dto/request/remove-supplier-quotation-posting.dto';
import { UpdateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation.dto';
import { UpdateSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation-item.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { PoQuotationDetailDto } from './dto/entity/po-quotation-detail.dto';
import type { QuotationPostingOptionsDto } from './dto/entity/quotation-posting-options.dto';
import { PoQuotationsService } from './services/po-quotations.service';

@Controller()
export class PoQuotationsController {
  private readonly logger = new Logger(PoQuotationsController.name);

  constructor(private readonly service: PoQuotationsService) {}

  // Records a draft quotation of the purchasing organization
  @MessagePattern({ cmd: 'po.quotations.create' })
  create(
    @Payload() dto: CreateSupplierQuotationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; quotationNumber: string }>> {
    this.logger.log(`po.quotations.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Adds a line to a draft quotation
  @MessagePattern({ cmd: 'po.quotations.items.add' })
  addItem(@Payload() dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.add — quotationId: ${dto.quotationId}`);
    return this.service.addItem(dto);
  }

  // Changes a quotation's header
  @MessagePattern({ cmd: 'po.quotations.update' })
  update(@Payload() dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Changes a line of a draft quotation
  @MessagePattern({ cmd: 'po.quotations.items.update' })
  updateItem(@Payload() dto: UpdateSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.update — id: ${dto.id}`);
    return this.service.updateItem(dto);
  }

  // Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site
  @MessagePattern({ cmd: 'po.quotations.post' })
  post(@Payload() dto: PostSupplierQuotationDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.post — quotationId: ${dto.quotationId}, sites: ${dto.siteIds?.length ?? 0}`);
    return this.service.post(
      dto.quotationId,
      headers.userId || null,
      dto.siteIds ?? [],
      purchasingOrgWorkspaceOf(headers),
    );
  }

  // Returns a quotation with its lines and the currencies its supplier is ordered from in
  @MessagePattern({ cmd: 'po.quotations.findById' })
  findById(@Payload() data: { id: string }): Promise<PoQuotationDetailDto> {
    this.logger.log(`po.quotations.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns the purchasing organization's quotations from every supplier
  @MessagePattern({ cmd: 'po.quotations.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    this.logger.log('po.quotations.table');
    return this.service.findForTable(state);
  }

  // Returns one page of what a quotation's posting wrote, created or changed
  @MessagePattern({ cmd: 'po.quotations.postingChanges.table' })
  postingChangesTable(
    @Payload() data: { quotationId: string } & TableState,
  ): Promise<{ result: SupplierQuotationPostingChangeDto[]; count: number }> {
    this.logger.log(`po.quotations.postingChanges.table — quotationId: ${data.quotationId}`);
    const { quotationId, ...state } = data;
    return this.service.findPostingChangesForTable(quotationId, state);
  }

  // Counts a quotation's lines and its posting's changes, one per tab of its page
  @MessagePattern({ cmd: 'po.quotations.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<SupplierQuotationCountsDto> {
    this.logger.log(`po.quotations.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Returns whether the quotation can be posted to every site and to each site of the purchasing organization
  @MessagePattern({ cmd: 'po.quotations.findPostingOptions' })
  findPostingOptions(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<QuotationPostingOptionsDto> {
    this.logger.log(`po.quotations.findPostingOptions — id: ${data.id}`);
    return this.service.findPostingOptions(data.id, purchasingOrgWorkspaceOf(headers));
  }

  // Deletes a quotation, removing its posting and prices first
  @MessagePattern({ cmd: 'po.quotations.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }

  // Removes a line from a draft quotation
  @MessagePattern({ cmd: 'po.quotations.items.delete' })
  removeItem(@Payload() data: { quotationId: string; id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.delete — id: ${data.id}`);
    return this.service.removeItem(data.quotationId, data.id);
  }

  // Removes the quotation's posting with its prices
  @MessagePattern({ cmd: 'po.quotations.postings.delete' })
  removePosting(@Payload() dto: RemoveSupplierQuotationPostingDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.postings.delete — quotationId: ${dto.quotationId}`);
    return this.service.removePosting(dto.quotationId);
  }
}
