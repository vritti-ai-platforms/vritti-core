import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { Global, Module } from '@nestjs/common';
import { LegalEntityContextCacheService } from './legal-entity-context-cache.service';
import { LegalEntityContextResolverService } from './legal-entity-context-resolver.service';

@Global()
@Module({
  imports: [LegalEntityDomainModule],
  providers: [LegalEntityContextCacheService, LegalEntityContextResolverService],
  exports: [LegalEntityContextCacheService, LegalEntityContextResolverService],
})
export class LegalEntityContextModule {}
