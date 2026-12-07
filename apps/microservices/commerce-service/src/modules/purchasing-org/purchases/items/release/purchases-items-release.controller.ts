import { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseReleasePreviewDto } from './dto/entity/purchase-release-preview.dto';
import { PurchasesItemsReleaseService } from './services/purchases-items-release.service';

@Controller()
export class PurchasesItemsReleaseController {
  private readonly logger = new Logger(PurchasesItemsReleaseController.name);

  constructor(private readonly service: PurchasesItemsReleaseService) {}

  // Releases fully allocated items for ordering, joining the open draft PO of each item's site, supplier, purchasing
  // group and currency
  @MessagePattern({ cmd: 'po.purchases.items.release' })
  release(
    @Payload() dto: ReleasePurchaseItemsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.release — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.release(dto, {
      sites,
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

  // Previews which draft POs a release joins or makes, the rates it needs and what keeps each item back
  @MessagePattern({ cmd: 'po.purchases.items.releasePreview' })
  releasePreview(
    @Payload() dto: PurchaseItemIdsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseReleasePreviewDto> {
    this.logger.log(`po.purchases.items.releasePreview — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.findReleasePreview(dto, {
      sites,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }
}
