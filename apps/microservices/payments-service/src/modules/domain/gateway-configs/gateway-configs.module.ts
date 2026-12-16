import { Module } from '@nestjs/common';
import { CredentialsCryptoService } from '@/common/services/credentials-crypto.service';
import { GatewayConfigsDomainRepository } from './repositories/gateway-configs.repository';
import { GatewayConfigsDomainService } from './services/gateway-configs.service';

@Module({
  providers: [GatewayConfigsDomainService, GatewayConfigsDomainRepository, CredentialsCryptoService],
  exports: [GatewayConfigsDomainService, GatewayConfigsDomainRepository],
})
export class GatewayConfigsDomainModule {}
