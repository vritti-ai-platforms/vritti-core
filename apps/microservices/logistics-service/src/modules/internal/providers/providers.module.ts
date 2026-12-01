import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { Module } from '@nestjs/common';
import { ProvidersController } from './root/providers.controller';
import { ProvidersService } from './root/services/providers.service';

// What Vritti Cloud asks while a logistics provider account is set up: which providers exist and whether an account's
// credentials work. Reached only through core's cloud-facing routes; nothing is stored
@Module({
  imports: [ProvidersDomainModule],
  controllers: [ProvidersController],
  providers: [ProvidersService],
})
export class InternalProvidersModule {}
