import { Controller, Get, Logger, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { SessionTypeValues } from '@/db/schema';
import { AppDomainService } from '@/modules/domain/app/services/app.service';
import { LegalEntityId, OrgId, PurchasingOrgId, SiteId } from '@/security/decorators';
import { ApiSelectApps, ApiSelectPurchasingOrganizations, ApiSelectSites } from './docs/select-api.docs';
import { SiteSelectQueryDto } from './dto/site-select-query.dto';
import { PurchasingOrgSelectApiService } from './services/purchasing-org-select-api.service';
import { SiteSelectApiService } from './services/site-select-api.service';

@ApiTags('Core - Select')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@Controller('select-api')
export class CoreSelectApiController {
  private readonly logger = new Logger(CoreSelectApiController.name);

  constructor(
    private readonly appService: AppDomainService,
    private readonly siteSelectApiService: SiteSelectApiService,
    private readonly purchasingOrgSelectApiService: PurchasingOrgSelectApiService,
  ) {}

  // Returns paginated app options for select dropdowns
  @Get('apps')
  @ApiSelectApps()
  selectApps(@OrgId() orgId: string, @Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/apps (search=${query.search ?? 'none'})`);
    return this.appService.findForSelect(orgId, query);
  }

  // Returns the session workspace's active sites for select dropdowns — a purchasing organization's, else the legal
  // entity's — optionally only the given ones; outside both there are none
  @Get('sites')
  @ApiSelectSites()
  selectSites(
    @LegalEntityId() legalEntityId: string | undefined,
    @PurchasingOrgId() purchasingOrganizationId: string | undefined,
    @Query() query: SiteSelectQueryDto,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/sites (search=${query.search ?? 'none'})`);
    return this.siteSelectApiService.findForSelect({ legalEntityId, purchasingOrganizationId }, query);
  }

  // Returns the purchasing organizations the session workspace reads for select dropdowns: a site's, those serving a
  // legal entity, else the organization's
  @Get('purchasing-organizations')
  @ApiSelectPurchasingOrganizations()
  selectPurchasingOrganizations(
    @LegalEntityId() legalEntityId: string | undefined,
    @SiteId() siteId: string | undefined,
    @Query() query: SelectOptionsQueryDto,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/purchasing-organizations (search=${query.search ?? 'none'})`);
    return this.purchasingOrgSelectApiService.findForSelect({ legalEntityId, siteId }, query);
  }
}
