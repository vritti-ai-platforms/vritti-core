import { Module } from '@nestjs/common';
import { DelhiveryModule } from '@/providers/delhivery/delhivery.module';
import { DelhiveryHttpService } from '@/providers/delhivery/services/delhivery-http.service';
import { ShadowfaxHttpService } from '@/providers/shadowfax/services/shadowfax-http.service';
import { ShadowfaxModule } from '@/providers/shadowfax/shadowfax.module';
import { DelhiveryTransport } from './delhivery/delhivery.transport';
import { ProviderRegistry } from './provider-registry';
import { ShadowfaxTransport } from './shadowfax/shadowfax.transport';

// The registry is built from one factory so the transports are plain instances keyed by code. Every provider is its
// own standalone class over its own client. Adding one means a folder here, a folder under providers, and a line below.
@Module({
  imports: [ShadowfaxModule, DelhiveryModule],
  providers: [
    {
      provide: ProviderRegistry,
      inject: [ShadowfaxHttpService, DelhiveryHttpService],
      useFactory: (shadowfax: ShadowfaxHttpService, delhivery: DelhiveryHttpService) =>
        new ProviderRegistry([new ShadowfaxTransport(shadowfax), new DelhiveryTransport(delhivery)]),
    },
  ],
  exports: [ProviderRegistry],
})
export class ProvidersDomainModule {}
