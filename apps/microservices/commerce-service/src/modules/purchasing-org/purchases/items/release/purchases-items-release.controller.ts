import { PurchaseAllocationIdsDto } from '@domain/purchases/dto/request/purchase-allocation-ids.dto';
import { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseReleasePreviewDto } from './dto/entity/purchase-release-preview.dto';
import { PreviewAllocationsReleaseDto } from './dto/request/preview-allocations-release.dto';
import { PreviewItemsReleaseDto } from './dto/request/preview-items-release.dto';
import { ReleaseAllocationsDto } from './dto/request/release-allocations.dto';
import { ReleaseItemsDto } from './dto/request/release-items.dto';
import { PurchasesItemsReleaseService } from './services/purchases-items-release.service';

@Controller()
export class PurchasesItemsReleaseController {
  private readonly logger = new Logger(PurchasesItemsReleaseController.name);

  constructor(private readonly service: PurchasesItemsReleaseService) {}

  // Releases fully allocated items for ordering, joining the open draft PO of each item's site, supplier, purchasing
  // group and currency
  @MessagePattern({ cmd: 'po.purchases.items.release' })
  release(
    @Payload() dto: ReleaseItemsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.release — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.release(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }

  // Releases allocations on their own for ordering, each joining the open draft PO of its item's site, supplier,
  // purchasing group and currency
  @MessagePattern({ cmd: 'po.purchases.allocations.release' })
  releaseAllocations(
    @Payload() dto: ReleaseAllocationsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.allocations.release — id: ${dto.id}, allocations: ${dto.allocationIds.length}`);
    return this.service.releaseAllocations(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  @MessagePattern({ cmd: 'po.purchases.items.unrelease' })
  unrelease(@Payload() dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.unrelease — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.unrelease(dto);
  }

  // Takes released allocations back to allocating while nothing of them is past a draft PO
  @MessagePattern({ cmd: 'po.purchases.allocations.unrelease' })
  unreleaseAllocations(@Payload() dto: PurchaseAllocationIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.allocations.unrelease — id: ${dto.id}, allocations: ${dto.allocationIds.length}`);
    return this.service.unreleaseAllocations(dto);
  }

  // Previews which draft POs a release joins or makes, the rates it needs and what keeps each item back
  @MessagePattern({ cmd: 'po.purchases.items.releasePreview' })
  releasePreview(
    @Payload() dto: PreviewItemsReleaseDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseReleasePreviewDto> {
    this.logger.log(`po.purchases.items.releasePreview — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.findReleasePreview(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }

  // Previews an allocation release as releasePreview does an item release, what keeps each allocation back
  @MessagePattern({ cmd: 'po.purchases.allocations.releasePreview' })
  allocationReleasePreview(
    @Payload() dto: PreviewAllocationsReleaseDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseReleasePreviewDto> {
    this.logger.log(
      `po.purchases.allocations.releasePreview — id: ${dto.id}, allocations: ${dto.allocationIds.length}`,
    );
    return this.service.findAllocationReleasePreview(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }
}
