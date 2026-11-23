import { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PurchaseReleasePreviewDto } from './dto/entity/purchase-release-preview.dto';
import { PurchasesItemsReleaseService } from './services/purchases-items-release.service';

@Controller()
export class PurchasesItemsReleaseController {
  private readonly logger = new Logger(PurchasesItemsReleaseController.name);

  constructor(private readonly service: PurchasesItemsReleaseService) {}

  // Releases fully allocated items for ordering, joining their suppliers' open draft POs at the site
  @MessagePattern({ cmd: 'site.purchases.items.release' })
  release(
    @Payload() dto: ReleasePurchaseItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.release — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.release(dto, {
      leCurrencyCode: headers.leCurrencyCode,
      siteTimezone: headers.siteTimezone || undefined,
      userId: headers.userId || null,
    });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  @MessagePattern({ cmd: 'site.purchases.items.unrelease' })
  unrelease(@Payload() dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.unrelease — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.unrelease(dto);
  }

  // Previews which draft POs a release joins or makes, the rates it needs and what keeps each item back
  @MessagePattern({ cmd: 'site.purchases.items.releasePreview' })
  releasePreview(
    @Payload() dto: PurchaseItemIdsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseReleasePreviewDto> {
    this.logger.log(`site.purchases.items.releasePreview — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.findReleasePreview(dto, {
      leCurrencyCode: headers.leCurrencyCode,
      siteTimezone: headers.siteTimezone || undefined,
      userId: headers.userId || null,
    });
  }
}
