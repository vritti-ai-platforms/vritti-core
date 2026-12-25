import { DistributionChannelDomainService } from '@domain/organization/services/distribution-channel.service';
import { Controller, Get, Logger, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import {
  ApiSelectModes,
  SelectModeQuery,
  type SelectModeQueryOf,
  SelectOptionsQueryDto,
  type SelectQueryResult,
} from '@vritti/api-sdk/select';
import { SessionTypeValues } from '@/db/schema';
import { AppDomainService } from '@/modules/domain/app/services/app.service';
import { LegalEntityId, OrgId, PurchasingOrgId, SalesOrgId, SiteId } from '@/security/decorators';
import {
  ApiSelectApps,
  ApiSelectDistributionChannels,
  ApiSelectLegalEntities,
  ApiSelectPurchasingOrganizations,
  ApiSelectSites,
} from './docs/select-api.docs';
import { LEGAL_ENTITY_SELECT_MODES } from './dto/legal-entity-select-query.dto';
import { PURCHASING_ORGANIZATION_SELECT_MODES } from './dto/purchasing-organization-select-query.dto';
import { SITE_SELECT_MODES } from './dto/site-select-query.dto';
import { LegalEntitySelectApiService } from './services/legal-entity-select-api.service';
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
    private readonly distributionChannelService: DistributionChannelDomainService,
    private readonly siteSelectApiService: SiteSelectApiService,
    private readonly legalEntitySelectApiService: LegalEntitySelectApiService,
    private readonly purchasingOrgSelectApiService: PurchasingOrgSelectApiService,
  ) {}

  // Returns paginated app options for select dropdowns
  @Get('apps')
  @ApiSelectApps()
  selectApps(@OrgId() orgId: string, @Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/apps (search=${query.search ?? 'none'})`);
    return this.appService.findForSelect(orgId, query);
  }

  // Returns active sites for select dropdowns in the request's mode: workspace (the default) the session workspace's — a
  // purchasing organization's, a sales organization's delivering sites, else the legal entity's — optionally only the given ones; organization every site of the
  // organization, in the organization workspace
  @Get('sites')
  @ApiSelectSites()
  @ApiSelectModes(SITE_SELECT_MODES)
  selectSites(
    @OrgId() orgId: string,
    @LegalEntityId() legalEntityId: string | undefined,
    @PurchasingOrgId() purchasingOrganizationId: string | undefined,
    @SalesOrgId() salesOrganizationId: string | undefined,
    @SiteId() siteId: string | undefined,
    @SelectModeQuery(SITE_SELECT_MODES) query: SelectModeQueryOf<typeof SITE_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/sites — ${query.mode} (search=${query.search ?? 'none'})`);
    return this.siteSelectApiService.findForSelect(
      { orgId, legalEntityId, purchasingOrganizationId, salesOrganizationId, siteId },
      query,
    );
  }

  // Returns the channels the session's sales organization sells through; every channel of the organization elsewhere
  @Get('distribution-channels')
  @ApiSelectDistributionChannels()
  selectDistributionChannels(
    @SalesOrgId() salesOrganizationId: string | undefined,
    @Query() query: SelectOptionsQueryDto,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/distribution-channels (search=${query.search ?? 'none'})`);
    return this.distributionChannelService.findForSelect(query, salesOrganizationId);
  }

  // Returns the organization's legal entities as select options, in the request's mode
  @Get('legal-entities')
  @ApiSelectLegalEntities()
  @ApiSelectModes(LEGAL_ENTITY_SELECT_MODES)
  selectLegalEntities(
    @SelectModeQuery(LEGAL_ENTITY_SELECT_MODES) query: SelectModeQueryOf<typeof LEGAL_ENTITY_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/legal-entities — ${query.mode} (search=${query.search ?? 'none'})`);
    return this.legalEntitySelectApiService.findForSelect(query);
  }

  // Returns the purchasing organizations the session workspace reads for select dropdowns: a site's, those serving a
  // legal entity, else the organization's
  @Get('purchasing-organizations')
  @ApiSelectPurchasingOrganizations()
  @ApiSelectModes(PURCHASING_ORGANIZATION_SELECT_MODES)
  selectPurchasingOrganizations(
    @LegalEntityId() legalEntityId: string | undefined,
    @SiteId() siteId: string | undefined,
    @SelectModeQuery(PURCHASING_ORGANIZATION_SELECT_MODES) query: SelectModeQueryOf<
      typeof PURCHASING_ORGANIZATION_SELECT_MODES
    >,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /select-api/purchasing-organizations — ${query.mode} (search=${query.search ?? 'none'})`);
    return this.purchasingOrgSelectApiService.findForSelect({ legalEntityId, siteId }, query);
  }
}
