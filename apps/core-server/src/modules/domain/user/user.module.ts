import { Module } from '@nestjs/common';
import { OrganizationDomainModule } from '../organization/organization.module';
import { SessionDomainModule } from '../session/session.module';
import { UserDomainRepository } from './repositories/user.repository';
import { UserProfileChangesDomainRepository } from './repositories/user-profile-changes.repository';
import { UserDomainService } from './services/user.service';

@Module({
  imports: [SessionDomainModule, OrganizationDomainModule],
  providers: [UserDomainService, UserDomainRepository, UserProfileChangesDomainRepository],
  exports: [UserDomainService, UserDomainRepository],
})
export class UserDomainModule {}
