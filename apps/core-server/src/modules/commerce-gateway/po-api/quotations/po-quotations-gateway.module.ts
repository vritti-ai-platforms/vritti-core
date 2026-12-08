import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoQuotationsGatewayController } from './po-quotations-gateway.controller';
import { PoQuotationsGatewayService } from './services/po-quotations-gateway.service';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [PoQuotationsGatewayController],
  providers: [PoQuotationsGatewayService],
})
export class PoQuotationsGatewayModule {}
