import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '@/modules/commerce-gateway/commerce-gateway-services.module';
import { BankAccountInternalController } from './bank-accounts/bank-account-internal.controller';
import { DistributionChannelController } from './distribution-channels/distribution-channel.controller';
import { DivisionController } from './divisions/division.controller';
import { LegalEntityController } from './legal-entities/legal-entity.controller';
import { LogisticsProviderAccountInternalController } from './logistics-provider-accounts/logistics-provider-account-internal.controller';
import { LogisticsProviderAssignmentInternalController } from './logistics-provider-assignments/logistics-provider-assignment-internal.controller';
import { PaymentGatewayConfigInternalController } from './payment-gateway-configs/payment-gateway-config-internal.controller';
import { PayoutAccountInternalController } from './payout-accounts/payout-account-internal.controller';
import { PayoutChannelInternalController } from './payout-channels/payout-channel-internal.controller';
import { PurchasingOrganizationController } from './purchasing-organizations/purchasing-organization.controller';
import { StructureController } from './root/structure.controller';
import { SalesOrganizationController } from './sales-organizations/sales-organization.controller';
import { SiteController } from './sites/site.controller';
import { StructureServicesModule } from './structure-services.module';
import { TaxJurisdictionInternalController } from './tax-jurisdictions/tax-jurisdiction-internal.controller';
import { TaxRegistrationInternalController } from './tax-registrations/tax-registration-internal.controller';

// The internal structure surface: controllers only.
@Module({
  imports: [StructureServicesModule, CommerceGatewayServicesModule],
  controllers: [
    StructureController,
    LegalEntityController,
    SiteController,
    PurchasingOrganizationController,
    SalesOrganizationController,
    DivisionController,
    DistributionChannelController,
    TaxRegistrationInternalController,
    TaxJurisdictionInternalController,
    BankAccountInternalController,
    PaymentGatewayConfigInternalController,
    PayoutAccountInternalController,
    PayoutChannelInternalController,
    LogisticsProviderAccountInternalController,
    LogisticsProviderAssignmentInternalController,
  ],
})
export class StructureApiModule {}
