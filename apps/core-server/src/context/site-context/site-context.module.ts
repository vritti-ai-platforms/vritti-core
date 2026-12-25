import { SiteDomainModule } from '@domain/site/site.module';
import { Global, Module } from '@nestjs/common';
import { SiteContextCacheService } from './site-context-cache.service';
import { SiteContextResolverService } from './site-context-resolver.service';

@Global()
@Module({
  imports: [SiteDomainModule],
  providers: [SiteContextCacheService, SiteContextResolverService],
  exports: [SiteContextCacheService, SiteContextResolverService],
})
export class SiteContextModule {}
