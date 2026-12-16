import { Module } from '@nestjs/common';
import { GatewayConfigsDomainRepository } from './repositories/gateway-configs.repository';
import { GatewayConfigsDomainService } from './services/gateway-configs.service';

@Module({
  providers: [GatewayConfigsDomainService, GatewayConfigsDomainRepository],
  exports: [GatewayConfigsDomainService, GatewayConfigsDomainRepository],
})
export class GatewayConfigsDomainModule {}
