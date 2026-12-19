import { Module } from '@nestjs/common';
import { SiteWorkspacesDomainRepository } from './repositories/site-workspaces.repository';
import { SiteWorkspacesDomainService } from './services/site-workspaces.service';

@Module({
  providers: [SiteWorkspacesDomainService, SiteWorkspacesDomainRepository],
  exports: [SiteWorkspacesDomainService],
})
export class SiteWorkspacesDomainModule {}
