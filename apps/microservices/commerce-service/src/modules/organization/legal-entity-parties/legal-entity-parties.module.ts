import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyBankAccountsDomainModule } from '@domain/party-bank-accounts/party-bank-accounts.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { Module } from '@nestjs/common';
import { LegalEntityBankAccountsController } from './bank-accounts/legal-entity-bank-accounts.controller';
import { LegalEntityBankAccountsService } from './bank-accounts/services/legal-entity-bank-accounts.service';
import { LegalEntityRegistrationsController } from './registrations/legal-entity-registrations.controller';
import { LegalEntityRegistrationsService } from './registrations/services/legal-entity-registrations.service';
import { LegalEntityPartiesController } from './root/legal-entity-parties.controller';

@Module({
  imports: [PartiesDomainModule, PartyBankAccountsDomainModule, SupplierLeEnrollmentsDomainModule],
  controllers: [LegalEntityPartiesController, LegalEntityRegistrationsController, LegalEntityBankAccountsController],
  providers: [LegalEntityRegistrationsService, LegalEntityBankAccountsService],
})
export class OrgLegalEntityPartiesModule {}
