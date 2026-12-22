import { UserDomainModule } from '@domain/user/user.module';
import { UserRoleDomainModule } from '@domain/user-role/user-role.module';
import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '@/modules/commerce-gateway/commerce-gateway-services.module';
import { UserController } from './controllers/user.controller';
import { UserRoleController } from './controllers/user-role.controller';
import { UsersService } from './services/users.service';

@Module({
  imports: [UserDomainModule, UserRoleDomainModule, CommerceGatewayServicesModule],
  controllers: [UserController, UserRoleController],
  providers: [UsersService],
})
export class UserApiModule {}
