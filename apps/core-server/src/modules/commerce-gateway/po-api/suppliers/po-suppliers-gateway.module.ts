import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { UserDomainModule } from '@domain/user/user.module';
import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoSuppliersGatewayController } from './po-suppliers-gateway.controller';
import { PoSuppliersGatewayService } from './services/po-suppliers-gateway.service';

@Module({
  imports: [CommerceGatewayServicesModule, UserDomainModule, LegalEntityDomainModule],
  controllers: [PoSuppliersGatewayController],
  providers: [PoSuppliersGatewayService],
})
export class PoSuppliersGatewayModule {}
