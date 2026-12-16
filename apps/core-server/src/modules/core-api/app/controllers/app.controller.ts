import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require, SkipCsrf } from '@vritti/api-sdk/auth';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { AppDomainService } from '@/modules/domain/app/services/app.service';
import { OrgId } from '@/security/decorators/org-id.decorator';
import { CreateAppInternalDto } from '../dto/request/create-app-internal.dto';
import { UpdateAppInternalDto } from '../dto/request/update-app-internal.dto';
import { AppResponseDto } from '../dto/response/app-response.dto';
import { AppSigningKeyResponseDto } from '../dto/response/app-signing-key-response.dto';
import { AppService } from '../services/app-api.service';

@ApiTags('Apps')
@Controller('apps')
@SkipCsrf()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(
    private readonly appService: AppDomainService,
    private readonly appApiService: AppService,
  ) {}

  @Post('internal')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.CREATED)
  async createFromCloud(@OrgId() orgId: string, @Body() dto: CreateAppInternalDto): Promise<AppResponseDto> {
    this.logger.log(`POST /apps/internal — ${dto.type} for org ${orgId}`);
    const app = await this.appService.create({
      organizationId: orgId,
      name: dto.name,
      type: dto.type,
      permissions: dto.permissions,
      allowedOrigins: dto.allowedOrigins,
    });
    return new AppResponseDto(app);
  }

  @Get('internal')
  @Require(AuthType.Cloud)
  async listFromCloud(@OrgId() orgId: string): Promise<AppResponseDto[]> {
    this.logger.log(`GET /apps/internal — org ${orgId}`);
    const apps = await this.appService.listForOrg(orgId);
    return apps.map((app) => new AppResponseDto(app));
  }

  // The private key, on demand
  @Get('internal/:id/signing-key')
  @Require(AuthType.Cloud)
  async revealSigningKey(@Param('id') id: string, @OrgId() orgId: string): Promise<AppSigningKeyResponseDto> {
    this.logger.log(`GET /apps/internal/${id}/signing-key`);
    const app = await this.requireApp(id, orgId);
    return new AppSigningKeyResponseDto(app.clientId, app.signingKey);
  }

  @Patch('internal/:id')
  @Require(AuthType.Cloud)
  async updateFromCloud(
    @Param('id') id: string,
    @OrgId() orgId: string,
    @Body() dto: UpdateAppInternalDto,
  ): Promise<AppResponseDto> {
    this.logger.log(`PATCH /apps/internal/${id}`);
    await this.requireApp(id, orgId);

    if (dto.name !== undefined) await this.appService.rename(id, dto.name);
    if (dto.permissions !== undefined) await this.appService.setPermissions(id, dto.permissions);
    if (dto.baseUrl !== undefined) await this.appService.setBaseUrl(id, dto.baseUrl);
    if (dto.allowedOrigins !== undefined) await this.appService.setAllowedOrigins(id, dto.allowedOrigins);
    const app =
      dto.isActive !== undefined ? await this.appService.setActive(id, dto.isActive) : await this.requireApp(id, orgId);

    return new AppResponseDto(app);
  }

  // New keypair, same client id — the caller swaps one value, not two
  @Post('internal/:id/rotate')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.OK)
  async rotateFromCloud(@Param('id') id: string, @OrgId() orgId: string): Promise<AppSigningKeyResponseDto> {
    this.logger.log(`POST /apps/internal/${id}/rotate`);
    await this.requireApp(id, orgId);
    const app = await this.appService.rotate(id);
    return new AppSigningKeyResponseDto(app.clientId, app.signingKey);
  }

  // A POST rather than a DELETE because `CoreHttpService.delete` carries no query string and no body, so a true DELETE could not name the org scope every route here requires
  @Post('internal/:id/delete')
  @Require(AuthType.Cloud)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFromCloud(@Param('id') id: string, @OrgId() orgId: string): Promise<void> {
    this.logger.log(`POST /apps/internal/${id}/delete`);
    const app = await this.requireApp(id, orgId);
    await this.appApiService.delete(app);
  }

  private async requireApp(id: string, orgId: string) {
    const app = await this.appService.findInOrg(id, orgId);
    if (!app) {
      throw new NotFoundException({
        label: 'App Not Found',
        detail: 'That app does not exist for this organization.',
      });
    }
    return app;
  }
}
