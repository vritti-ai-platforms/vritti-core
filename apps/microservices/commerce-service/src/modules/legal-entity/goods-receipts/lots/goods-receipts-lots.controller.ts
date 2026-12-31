import type { GoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/entity/goods-receipt-lot.dto';
import { AddGoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/request/add-goods-receipt-lot.dto';
import { UpdateGoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/request/update-goods-receipt-lot.dto';
import { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { GoodsReceiptsLotsService } from '@/modules/site/goods-receipts/lots/services/goods-receipts-lots.service';

@Controller()
export class LeGoodsReceiptsLotsController {
  private readonly logger = new Logger(LeGoodsReceiptsLotsController.name);

  constructor(
    private readonly lotsService: GoodsReceiptLotsDomainService,
    private readonly service: GoodsReceiptsLotsService,
  ) {}

  // Adds a lot to a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.addLot' })
  addLot(
    @Payload() dto: AddGoodsReceiptLotDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<GoodsReceiptLotDto>> {
    this.logger.log(`le.goodsReceipts.addLot — item: ${dto.itemId}, lot: ${dto.lotNumber}`);
    return this.service.addLot(dto, leCurrencyCode);
  }

  // Changes a lot of a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.updateLot' })
  updateLot(
    @Payload() dto: UpdateGoodsReceiptLotDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.goodsReceipts.updateLot — lot: ${dto.lotId}`);
    return this.service.updateLot(dto, leCurrencyCode);
  }

  // Returns one lot of a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.lotById' })
  lotById(
    @Payload() data: { goodsReceiptId: string; itemId: string; lotId: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<GoodsReceiptLotDto> {
    this.logger.log(`le.goodsReceipts.lotById — lot: ${data.lotId}`);
    return this.lotsService.findById(data.itemId, data.lotId, leCurrencyCode);
  }

  // Returns the lots of a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.lots' })
  lots(
    @Payload() data: { goodsReceiptId: string; itemId: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<GoodsReceiptLotDto[]> {
    this.logger.log(`le.goodsReceipts.lots — item: ${data.itemId}`);
    return this.lotsService.findByItem(data.itemId, leCurrencyCode);
  }

  // Removes a lot from a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.removeLot' })
  removeLot(@Payload() data: { goodsReceiptId: string; itemId: string; lotId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.goodsReceipts.removeLot — lot: ${data.lotId}`);
    return this.service.removeLot(data.goodsReceiptId, data.itemId, data.lotId);
  }
}
