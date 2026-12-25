import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { UserPermissionsDomainModule } from '@/modules/domain/user-permissions/user-permissions.module';
import { PermissionInterceptor } from './interceptors/permission.interceptor';
import { PermissionSetCacheService } from './services/permission-set-cache.service';

@Global()
@Module({
  imports: [UserPermissionsDomainModule],
  providers: [PermissionSetCacheService, { provide: APP_INTERCEPTOR, useClass: PermissionInterceptor }],
  exports: [PermissionSetCacheService],
})
export class RbacModule {}
