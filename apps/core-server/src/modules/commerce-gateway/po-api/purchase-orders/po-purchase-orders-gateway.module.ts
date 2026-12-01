import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoPurchaseOrdersGatewayController } from './po-purchase-orders-gateway.controller';
import { PoPurchaseOrdersGatewayService } from './services/po-purchase-orders-gateway.service';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [PoPurchaseOrdersGatewayController],
  providers: [PoPurchaseOrdersGatewayService],
})
export class PoPurchaseOrdersGatewayModule {}
