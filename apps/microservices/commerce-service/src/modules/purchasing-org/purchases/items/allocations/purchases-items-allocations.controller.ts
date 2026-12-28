import { CreatePurchaseAllocationsFromQuotationDto } from '@domain/purchase-item-allocations/dto/request/create-purchase-allocations-from-quotation.dto';
import { UpdatePurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/request/update-purchase-allocation.dto';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { AllocationOrderMultipleDto } from '@/modules/purchasing-org/purchases/items/allocations/dto/entity/allocation-order-multiple.dto';
import type { PurchaseItemAllocationRowDto } from '@/modules/purchasing-org/purchases/items/allocations/dto/entity/purchase-item-allocation-row.dto';
import { AllocatePurchaseItemDto } from './dto/request/allocate-purchase-item.dto';
import { AllocateToPreferredDto } from './dto/request/allocate-to-preferred.dto';
import { PurchasesAllocationsService } from './services/purchases-allocations.service';

@Controller()
export class PurchasesItemsAllocationsController {
  private readonly logger = new Logger(PurchasesItemsAllocationsController.name);

  constructor(private readonly service: PurchasesAllocationsService) {}

  // Allocates part of an unreleased purchase item to a supplier
  @MessagePattern({ cmd: 'po.purchases.items.allocations.create' })
  create(
    @Payload() dto: AllocatePurchaseItemDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `po.purchases.items.allocations.create — id: ${dto.id}, item: ${dto.purchaseItemId}, supplier: ${dto.supplierId}`,
    );
    return this.service.create(dto, sites);
  }

  // Allocates purchase items from posted quotation lines
  @MessagePattern({ cmd: 'po.purchases.items.allocations.createFromQuotation' })
  createFromQuotation(
    @Payload() dto: CreatePurchaseAllocationsFromQuotationDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchases.items.allocations.createFromQuotation — id: ${dto.id}, quotation: ${dto.supplierQuotationId ?? 'lines'}`,
    );
    return this.service.createFromQuotation(dto, sites);
  }

  // Allocates purchase items to their sites' preferred suppliers
  @MessagePattern({ cmd: 'po.purchases.items.allocations.createFromPreferred' })
  createFromPreferred(
    @Payload() dto: AllocateToPreferredDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchases.items.allocations.createFromPreferred — id: ${dto.id}, items: ${dto.purchaseItemIds.length}`,
    );
    return this.service.createFromPreferred(dto, sites);
  }

  // Changes an allocation
  @MessagePattern({ cmd: 'po.purchases.items.allocations.update' })
  update(
    @Payload() dto: UpdatePurchaseAllocationDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.allocations.update — id: ${dto.id}, allocation: ${dto.allocationId}`);
    return this.service.update(dto, sites);
  }

  // Returns one page of a purchase item's allocations, each with its supplier and where it stands
  @MessagePattern({ cmd: 'po.purchases.items.allocations.table' })
  table(
    @Payload() data: { id: string; itemId: string; siteTaxContexts: SiteTaxContextDto[] } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemAllocationRowDto[]; count: number }> {
    const { id, itemId, siteTaxContexts, ...state } = data;
    this.logger.log(`po.purchases.items.allocations.table — id: ${id}, item: ${itemId}`);
    return this.service.findForItemTable(id, itemId, state, sites, { siteTaxContexts, workspace: headers });
  }

  // Returns the step a supplier sells a purchase item in at the item's site, per unit
  @MessagePattern({ cmd: 'po.purchases.items.allocations.orderMultiples' })
  orderMultiples(
    @Payload() data: { id: string; itemId: string; supplierId: string },
  ): Promise<AllocationOrderMultipleDto[]> {
    this.logger.log(
      `po.purchases.items.allocations.orderMultiples — id: ${data.id}, item: ${data.itemId}, supplier: ${data.supplierId}`,
    );
    return this.service.findOrderMultiples(data.id, data.itemId, data.supplierId);
  }

  // Removes an allocation of an unreleased item
  @MessagePattern({ cmd: 'po.purchases.items.allocations.delete' })
  delete(
    @Payload() data: { id: string; allocationId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.allocations.delete — id: ${data.id}, allocation: ${data.allocationId}`);
    return this.service.delete(data.id, data.allocationId, sites);
  }
}
