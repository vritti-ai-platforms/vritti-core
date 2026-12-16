import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoStockTransfersGatewayController } from './po-stock-transfers-gateway.controller';
import { PoStockTransfersGatewayService } from './services/po-stock-transfers-gateway.service';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [PoStockTransfersGatewayController],
  providers: [PoStockTransfersGatewayService],
})
export class PoStockTransfersGatewayModule {}
