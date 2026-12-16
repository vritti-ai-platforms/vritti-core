import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyBankAccountsDomainModule } from '@domain/party-bank-accounts/party-bank-accounts.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { Module } from '@nestjs/common';
import { LegalEntityBankAccountsController } from './bank-accounts/legal-entity-bank-accounts.controller';
import { LegalEntityBankAccountsService } from './bank-accounts/services/legal-entity-bank-accounts.service';
import { LegalEntityPayoutAccountsController } from './payout-accounts/legal-entity-payout-accounts.controller';
import { LegalEntityPayoutAccountsService } from './payout-accounts/services/legal-entity-payout-accounts.service';
import { LegalEntityPayoutChannelsController } from './payout-channels/legal-entity-payout-channels.controller';
import { LegalEntityPayoutChannelsService } from './payout-channels/services/legal-entity-payout-channels.service';
import { LegalEntityRegistrationsController } from './registrations/legal-entity-registrations.controller';
import { LegalEntityRegistrationsService } from './registrations/services/legal-entity-registrations.service';
import { LegalEntityPartiesController } from './root/legal-entity-parties.controller';
import { LegalEntityPartiesService } from './root/services/legal-entity-parties-root.service';

@Module({
  imports: [PartiesDomainModule, PartyBankAccountsDomainModule, SupplierLeEnrollmentsDomainModule],
  controllers: [
    LegalEntityPartiesController,
    LegalEntityRegistrationsController,
    LegalEntityBankAccountsController,
    LegalEntityPayoutAccountsController,
    LegalEntityPayoutChannelsController,
  ],
  providers: [
    LegalEntityPartiesService,
    LegalEntityRegistrationsService,
    LegalEntityBankAccountsService,
    LegalEntityPayoutAccountsService,
    LegalEntityPayoutChannelsService,
  ],
})
export class OrgLegalEntityPartiesModule {}
