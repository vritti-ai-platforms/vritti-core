import { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PurchaseReleasePreviewDto } from '@/modules/site/purchases/items/release/dto/entity/purchase-release-preview.dto';
import { PurchasesItemsReleaseService } from '@/modules/site/purchases/items/release/services/purchases-items-release.service';

@Controller()
export class LePurchasesItemsReleaseController {
  private readonly logger = new Logger(LePurchasesItemsReleaseController.name);

  constructor(private readonly service: PurchasesItemsReleaseService) {}

  // Releases fully allocated items of a purchase at one of the legal entity's sites for ordering
  @MessagePattern({ cmd: 'le.purchases.items.release' })
  release(
    @Payload() dto: ReleasePurchaseItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.release — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.release(dto, { leCurrencyCode: headers.leCurrencyCode, userId: headers.userId || null });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  @MessagePattern({ cmd: 'le.purchases.items.unrelease' })
  unrelease(@Payload() dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.unrelease — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.unrelease(dto);
  }

  // Previews which draft POs a release joins or makes, the rates it needs and what keeps each item back
  @MessagePattern({ cmd: 'le.purchases.items.releasePreview' })
  releasePreview(
    @Payload() dto: PurchaseItemIdsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PurchaseReleasePreviewDto> {
    this.logger.log(`le.purchases.items.releasePreview — id: ${dto.id}, items: ${dto.itemIds.length}`);
    return this.service.findReleasePreview(dto, {
      leCurrencyCode: headers.leCurrencyCode,
      userId: headers.userId || null,
    });
  }
}
