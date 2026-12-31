import type { InventoryBatchResponseDto } from '@commerce/inventory-item-quants/dto/response/inventory-batch-response.dto';
import { Controller, Get, Logger, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { ApiFindById } from './docs/inventory-item-quants-gateway.docs';
import { InventoryItemQuantsGatewayService } from './services/inventory-item-quants-gateway.service';

@ApiTags('Commerce - Inventory Item Batches')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_INVENTORY_ITEMS.featureCode)
@Controller('site/inventory-item-quants')
export class InventoryItemQuantsGatewayController {
  private readonly logger = new Logger(InventoryItemQuantsGatewayController.name);

  constructor(private readonly service: InventoryItemQuantsGatewayService) {}

  // Returns one stock batch
  @Get(':id')
  @RequirePermission(SITE_INVENTORY_ITEMS.view)
  @ApiFindById()
  findById(@Param('id') id: string): Promise<InventoryBatchResponseDto> {
    this.logger.log(`GET /commerce-api/site/inventory-item-quants/${id}`);
    return this.service.findById(id);
  }
}
