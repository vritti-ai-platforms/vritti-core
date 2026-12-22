import type { UserProfileChangeDto } from '@domain/user/dto/entity/user-profile-change.dto';
import { CreateUserInternalDto } from '@domain/user/dto/request/create-user-internal.dto';
import { UpdateUserInternalDto } from '@domain/user/dto/request/update-user-internal.dto';
import type { UsersTableResponseDto } from '@domain/user/dto/response/users-table-response.dto';
import { UserDomainService } from '@domain/user/services/user.service';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require, SkipCsrf } from '@vritti/api-sdk/auth';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import { SessionTypeValues } from '@/db/schema';
import { OrgId } from '@/security/decorators/org-id.decorator';
import { MobileLookupDto } from '../../auth/root/dto/request/mobile-lookup.dto';
import { MobileLookupResponseDto } from '../../auth/root/dto/response/mobile-lookup-response.dto';
import {
  ApiCreateUser,
  ApiDeleteUser,
  ApiFindUserProfileChanges,
  ApiGetOrganizationsByEmail,
  ApiGetUsers,
  ApiResendInvite,
  ApiUpdateUser,
} from '../docs/user.docs';
import { UsersService } from '../services/users.service';

@ApiTags('Users')
@Controller('users')
@SkipCsrf()
export class UserController {
  private readonly logger = new Logger(UserController.name);

  constructor(
    private readonly userService: UserDomainService,
    private readonly usersService: UsersService,
  ) {}

  @Get('organizations-by-email')
  @Require(AuthType.Public)
  @ApiGetOrganizationsByEmail()
  async getOrganizationsByEmail(@Query() dto: MobileLookupDto): Promise<MobileLookupResponseDto> {
    this.logger.log(`GET /users/organizations-by-email?email=${dto.email}`);
    return this.userService.lookupOrganizationsByEmail(dto.email);
  }

  // Returns paginated user options for the select component
  @Get('select')
  @Require(AuthType.Session, SessionTypeValues.WEB, SessionTypeValues.MOBILE)
  findForSelect(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /users/select');
    return this.userService.findForSelect(query);
  }

  // Receives user creation from cloud-server via the internal API and upserts in nexus
  @Post('internal')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateUser()
  async createFromCloud(@OrgId() orgId: string, @Body() dto: CreateUserInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /api/users/internal — org ${orgId}`);
    return this.userService.createFromCloud(orgId, dto);
  }

  // Returns one page of the organization's portal users from the page request cloud sends for its data table
  @Post('internal/table')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.OK)
  @ApiGetUsers()
  async getUsersByOrg(@OrgId() orgId: string, @Body() page: InternalTablePageDto): Promise<UsersTableResponseDto> {
    this.logger.log(`POST /users/internal/table — org ${orgId}`);
    return this.userService.getUsersForTable(orgId, page);
  }

  // Updates a portal user's details
  @Patch('internal/:id')
  @Require(AuthType.Cloud)
  @ApiUpdateUser()
  async updateFromCloud(@Param('id') id: string, @Body() dto: UpdateUserInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /users/internal/${id}`);
    return this.userService.updateFromCloud(id, dto);
  }

  // Returns every recorded change to a portal user's name and email, the newest first
  @Get('internal/:id/profile-changes')
  @Require(AuthType.Cloud)
  @ApiFindUserProfileChanges()
  async findProfileChanges(@OrgId() orgId: string, @Param('id') id: string): Promise<UserProfileChangeDto[]> {
    this.logger.log(`GET /users/internal/${id}/profile-changes — org ${orgId}`);
    return this.userService.findProfileChanges(orgId, id);
  }

  // Permanently deletes a portal user with no recorded activity and signs out their live connections
  @Delete('internal/:id')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.OK)
  @ApiDeleteUser()
  async deleteFromCloud(@OrgId() orgId: string, @Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /users/internal/${id} — org ${orgId}`);
    return this.usersService.deleteFromCloud(orgId, id);
  }

  // Resends invitation email to a pending user with a fresh SET_PASSWORD token
  @Post('internal/:id/resend-invite')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.OK)
  @ApiResendInvite()
  async resendInvite(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /api/users/internal/${id}/resend-invite`);
    return this.userService.resendInvite(id);
  }
}
