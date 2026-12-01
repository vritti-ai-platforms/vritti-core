import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoPurchasesGatewayController } from './po-purchases-gateway.controller';
import { PoPurchasesGatewayService } from './services/po-purchases-gateway.service';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [PoPurchasesGatewayController],
  providers: [PoPurchasesGatewayService],
})
export class PoPurchasesGatewayModule {}
