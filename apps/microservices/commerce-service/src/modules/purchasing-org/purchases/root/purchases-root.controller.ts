import type { PurchaseDto } from '@domain/purchases/dto/entity/purchase.dto';
import type { PurchaseActionsDto } from '@domain/purchases/dto/entity/purchase-actions.dto';
import type { PurchaseCountsDto } from '@domain/purchases/dto/entity/purchase-counts.dto';
import type { PurchaseProgressDto } from '@domain/purchases/dto/entity/purchase-progress.dto';
import type { PurchaseTableRowDto } from '@domain/purchases/dto/entity/purchase-table-row.dto';
import { CancelPurchaseDto } from '@domain/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseMinQuotationsDto } from '@domain/purchases/dto/request/change-purchase-min-quotations.dto';
import { ChangePurchaseNotesDto } from '@domain/purchases/dto/request/change-purchase-notes.dto';
import { ClosePurchaseDto } from '@domain/purchases/dto/request/close-purchase.dto';
import { CreatePurchaseDto } from '@domain/purchases/dto/request/create-purchase.dto';
import { DisablePurchaseQuotationsDto } from '@domain/purchases/dto/request/disable-purchase-quotations.dto';
import { EnablePurchaseQuotationsDto } from '@domain/purchases/dto/request/enable-purchase-quotations.dto';
import { PurchaseRefDto } from '@domain/purchases/dto/request/purchase-ref.dto';
import { RejectPurchaseDto } from '@domain/purchases/dto/request/reject-purchase.dto';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import { PurchasesService } from './services/purchases-root.service';

@Controller()
export class PurchasesRootController {
  private readonly logger = new Logger(PurchasesRootController.name);

  constructor(
    private readonly purchasesService: PurchasesDomainService,
    private readonly service: PurchasesService,
  ) {}

  // Creates a purchase in the purchasing organization
  @MessagePattern({ cmd: 'po.purchases.create' })
  create(
    @Payload() dto: CreatePurchaseDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ id: string; purchaseNumber: string }>> {
    this.logger.log(`po.purchases.create${dto.siteId ? ` — for site ${dto.siteId}` : ''}`);
    return this.service.create(dto, headers, sites);
  }

  // Changes an open purchase's notes
  @MessagePattern({ cmd: 'po.purchases.changeNotes' })
  changeNotes(@Payload() dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.changeNotes — id: ${dto.id}`);
    return this.service.changeNotes(dto);
  }

  // Requires quotations on a purchase none of whose items is released yet
  @MessagePattern({ cmd: 'po.purchases.enableQuotations' })
  enableQuotations(@Payload() dto: EnablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.enableQuotations — id: ${dto.id}, minQuotations: ${dto.minQuotations}`);
    return this.service.enableQuotations(dto);
  }

  // Stops requiring quotations on an open purchase, with why
  @MessagePattern({ cmd: 'po.purchases.disableQuotations' })
  disableQuotations(@Payload() dto: DisablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.disableQuotations — id: ${dto.id}`);
    return this.service.disableQuotations(dto);
  }

  // Changes how many posted quotations each item needs before it is released
  @MessagePattern({ cmd: 'po.purchases.changeMinQuotations' })
  changeMinQuotations(@Payload() dto: ChangePurchaseMinQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.changeMinQuotations — id: ${dto.id}, minQuotations: ${dto.minQuotations}`);
    return this.service.changeMinQuotations(dto);
  }

  // Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
  @MessagePattern({ cmd: 'po.purchases.close' })
  close(@Payload() dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.close — id: ${dto.id}`);
    return this.service.close(dto);
  }

  // Cancels a purchase with a reason, taking what it has on POs off them
  @MessagePattern({ cmd: 'po.purchases.cancel' })
  cancel(@Payload() dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.cancel — id: ${dto.id}`);
    return this.service.cancel(dto);
  }

  // Sends a draft or rejected purchase of the purchasing organization's own for approval
  @MessagePattern({ cmd: 'po.purchases.submit' })
  submit(@Payload() dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.submit — id: ${dto.id}`);
    return this.service.submit(dto);
  }

  // Takes a submitted purchase of the purchasing organization's own back to a draft
  @MessagePattern({ cmd: 'po.purchases.withdraw' })
  withdraw(@Payload() dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.withdraw — id: ${dto.id}`);
    return this.service.withdraw(dto);
  }

  // Approves a purchase, submitted or not; it is fixed for whoever raised it from then on and bought from here
  @MessagePattern({ cmd: 'po.purchases.approve' })
  approve(@Payload() dto: PurchaseRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.approve — id: ${dto.id}`);
    return this.service.approve(dto);
  }

  // Sends a submitted purchase back to whoever raised it with a reason
  @MessagePattern({ cmd: 'po.purchases.reject' })
  reject(@Payload() dto: RejectPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.reject — id: ${dto.id}`);
    return this.service.reject(dto);
  }

  // Returns one purchase
  @MessagePattern({ cmd: 'po.purchases.findById' })
  findById(@Payload() data: { id: string }): Promise<PurchaseDto> {
    this.logger.log(`po.purchases.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the purchasing organization's purchases the caller's purchasing groups reach
  @MessagePattern({ cmd: 'po.purchases.table' })
  table(@Payload() state: TableState): Promise<{ result: PurchaseTableRowDto[]; count: number }> {
    this.logger.log('po.purchases.table');
    return this.purchasesService.findForTable(state);
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  @MessagePattern({ cmd: 'po.purchases.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<PurchaseCountsDto> {
    this.logger.log(`po.purchases.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  @MessagePattern({ cmd: 'po.purchases.findProgress' })
  findProgress(@Payload() data: { id: string }): Promise<PurchaseProgressDto> {
    this.logger.log(`po.purchases.findProgress — id: ${data.id}`);
    return this.service.findProgress(data.id);
  }

  // Returns the actions a purchase offers and why the others are blocked
  @MessagePattern({ cmd: 'po.purchases.findActions' })
  findActions(@Payload() data: { id: string }): Promise<PurchaseActionsDto> {
    this.logger.log(`po.purchases.findActions — id: ${data.id}`);
    return this.service.findActions(data.id);
  }

  // Deletes an open purchase none of whose items is released
  @MessagePattern({ cmd: 'po.purchases.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
