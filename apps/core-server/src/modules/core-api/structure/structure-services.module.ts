import { AppDomainModule } from '@domain/app/app.module';
import { CatalogDomainModule } from '@domain/catalog/catalog.module';
import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { SalesOrganizationDomainModule } from '@domain/sales-organization/sales-organization.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { UserRoleDomainModule } from '@domain/user-role/user-role.module';
import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '@/modules/commerce-gateway/commerce-gateway-services.module';
import { PaymentsGatewayServicesModule } from '@/modules/payments-gateway/payments-gateway-services.module';
import { BankAccountService } from './bank-accounts/services/bank-account-api.service';
import { DistributionChannelService } from './distribution-channels/services/distribution-channel-api.service';
import { DivisionService } from './divisions/services/division-api.service';
import { LegalEntityService } from './legal-entities/services/legal-entity-api.service';
import { LogisticsProviderAccountService } from './logistics-provider-accounts/services/logistics-provider-account-api.service';
import { LogisticsProviderAssignmentService } from './logistics-provider-assignments/services/logistics-provider-assignment-api.service';
import { PaymentGatewayConfigService } from './payment-gateway-configs/services/payment-gateway-config-api.service';
import { PayoutAccountService } from './payout-accounts/services/payout-account-api.service';
import { PayoutChannelService } from './payout-channels/services/payout-channel-api.service';
import { PurchasingOrganizationService } from './purchasing-organizations/services/purchasing-organization-api.service';
import { StructureService } from './root/services/structure-api.service';
import { SalesOrganizationService } from './sales-organizations/services/sales-organization-api.service';
import { SiteService } from './sites/services/site-api.service';
import { TaxRegistrationService } from './tax-registrations/services/tax-registration-api.service';

const services = [
  StructureService,
  LegalEntityService,
  SiteService,
  PurchasingOrganizationService,
  SalesOrganizationService,
  DivisionService,
  DistributionChannelService,
  TaxRegistrationService,
  BankAccountService,
  PaymentGatewayConfigService,
  PayoutAccountService,
  PayoutChannelService,
  LogisticsProviderAccountService,
  LogisticsProviderAssignmentService,
];

// Structure services, and nothing else
@Module({
  imports: [
    CommerceGatewayServicesModule,
    PaymentsGatewayServicesModule,
    AppDomainModule,
    LegalEntityDomainModule,
    SiteDomainModule,
    PurchasingOrganizationDomainModule,
    SalesOrganizationDomainModule,
    CatalogDomainModule,
    OrganizationDomainModule,
    UserRoleDomainModule,
  ],
  providers: services,
  exports: services,
})
export class StructureServicesModule {}
