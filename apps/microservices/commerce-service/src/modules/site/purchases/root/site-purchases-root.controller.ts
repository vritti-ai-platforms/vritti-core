import type { PurchaseDto, SitePurchaseView } from '@domain/purchases/dto/entity/purchase.dto';
import type { PurchaseActionsDto } from '@domain/purchases/dto/entity/purchase-actions.dto';
import type { PurchaseCountsDto } from '@domain/purchases/dto/entity/purchase-counts.dto';
import type { PurchaseProgressDto } from '@domain/purchases/dto/entity/purchase-progress.dto';
import type { PurchaseTableRowDto } from '@domain/purchases/dto/entity/purchase-table-row.dto';
import { CancelPurchaseDto } from '@domain/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseNotesDto } from '@domain/purchases/dto/request/change-purchase-notes.dto';
import { CreateSitePurchaseDto } from '@domain/purchases/dto/request/create-site-purchase.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { SitePurchasesService } from './services/site-purchases-root.service';

@Controller()
export class SitePurchasesRootController {
  private readonly logger = new Logger(SitePurchasesRootController.name);

  constructor(private readonly service: SitePurchasesService) {}

  // Raises a purchase at the site in a purchasing organization serving it
  @MessagePattern({ cmd: 'site.purchases.create' })
  create(
    @Payload() dto: CreateSitePurchaseDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    this.logger.log(`site.purchases.create — purchasing org: ${dto.purchasingOrganizationId}`);
    return this.service.create(dto, headers);
  }

  // Changes the notes of a purchase the site raised
  @MessagePattern({ cmd: 'site.purchases.changeNotes' })
  changeNotes(
    @Payload() dto: ChangePurchaseNotesDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.changeNotes — id: ${dto.id}`);
    return this.service.changeNotes(dto, headers.siteId);
  }

  // Cancels a purchase the site raised while nothing of it is allocated, with a reason
  @MessagePattern({ cmd: 'site.purchases.cancel' })
  cancel(@Payload() dto: CancelPurchaseDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.cancel — id: ${dto.id}`);
    return this.service.cancel(dto, headers.siteId);
  }

  // Returns one purchase the site sees
  @MessagePattern({ cmd: 'site.purchases.findById' })
  findById(@Payload() data: { id: string }): Promise<PurchaseDto> {
    this.logger.log(`site.purchases.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the purchases the site raised, or of the purchasing organizations' purchases holding its items
  @MessagePattern({ cmd: 'site.purchases.table' })
  table(
    @Payload() data: { view: SitePurchaseView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`site.purchases.table — view: ${view}`);
    return this.service.findForTable(headers.siteId, view, state);
  }

  // Counts a purchase's item lines for the site, their suppliers and its requested quotations
  @MessagePattern({ cmd: 'site.purchases.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<PurchaseCountsDto> {
    this.logger.log(`site.purchases.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Returns how far the site's items on a purchase have got
  @MessagePattern({ cmd: 'site.purchases.findProgress' })
  findProgress(@Payload() data: { id: string }): Promise<PurchaseProgressDto> {
    this.logger.log(`site.purchases.findProgress — id: ${data.id}`);
    return this.service.findProgress(data.id);
  }

  // Returns what the site may do with a purchase and why the rest is blocked
  @MessagePattern({ cmd: 'site.purchases.findActions' })
  findActions(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<PurchaseActionsDto> {
    this.logger.log(`site.purchases.findActions — id: ${data.id}`);
    return this.service.findActions(data.id, headers.siteId);
  }
}
