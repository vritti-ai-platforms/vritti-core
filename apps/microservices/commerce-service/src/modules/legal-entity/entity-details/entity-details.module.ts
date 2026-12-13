import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { PartyBankAccountsDomainModule } from '@domain/party-bank-accounts/party-bank-accounts.module';
import { PartyCommunicationsDomainModule } from '@domain/party-communications/party-communications.module';
import { PartyIdentifiersDomainModule } from '@domain/party-identifiers/party-identifiers.module';
import { PartyLicensesDomainModule } from '@domain/party-licenses/party-licenses.module';
import { PartyRelationshipsDomainModule } from '@domain/party-relationships/party-relationships.module';
import { PartySocialProfilesDomainModule } from '@domain/party-social-profiles/party-social-profiles.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { Module } from '@nestjs/common';
import { LeEntityDetailsAddressesController } from './addresses/entity-details-addresses.controller';
import { LeEntityDetailsAddressesService } from './addresses/services/entity-details-addresses.service';
import { LeEntityDetailsBankAccountsController } from './bank-accounts/entity-details-bank-accounts.controller';
import { LeEntityDetailsBankAccountsService } from './bank-accounts/services/entity-details-bank-accounts.service';
import { LeEntityDetailsCommunicationsController } from './communications/entity-details-communications.controller';
import { LeEntityDetailsCommunicationsService } from './communications/services/entity-details-communications.service';
import { LeEntityDetailsContactsController } from './contacts/entity-details-contacts.controller';
import { LeEntityDetailsContactsService } from './contacts/services/entity-details-contacts.service';
import { LeEntityDetailsIdentifiersController } from './identifiers/entity-details-identifiers.controller';
import { LeEntityDetailsIdentifiersService } from './identifiers/services/entity-details-identifiers.service';
import { LeEntityDetailsLicensesController } from './licenses/entity-details-licenses.controller';
import { LeEntityDetailsLicensesService } from './licenses/services/entity-details-licenses.service';
import { LeEntityDetailsRegistrationsController } from './registrations/entity-details-registrations.controller';
import { LeEntityDetailsRegistrationsService } from './registrations/services/entity-details-registrations.service';
import { LeEntityDetailsController } from './root/entity-details.controller';
import { LeEntityDetailsService } from './root/services/entity-details.service';
import { LeEntityDetailsSocialProfilesController } from './social-profiles/entity-details-social-profiles.controller';
import { LeEntityDetailsSocialProfilesService } from './social-profiles/services/entity-details-social-profiles.service';

@Module({
  imports: [
    PartiesDomainModule,
    PartyAddressesDomainModule,
    PartyBankAccountsDomainModule,
    PartyCommunicationsDomainModule,
    PartyIdentifiersDomainModule,
    PartyLicensesDomainModule,
    PartyRelationshipsDomainModule,
    PartySocialProfilesDomainModule,
    SupplierLeEnrollmentsDomainModule,
  ],
  controllers: [
    LeEntityDetailsController,
    LeEntityDetailsContactsController,
    LeEntityDetailsRegistrationsController,
    LeEntityDetailsIdentifiersController,
    LeEntityDetailsAddressesController,
    LeEntityDetailsLicensesController,
    LeEntityDetailsBankAccountsController,
    LeEntityDetailsCommunicationsController,
    LeEntityDetailsSocialProfilesController,
  ],
  providers: [
    // Root
    LeEntityDetailsService,
    // Sub-resources
    LeEntityDetailsContactsService,
    LeEntityDetailsRegistrationsService,
    LeEntityDetailsIdentifiersService,
    LeEntityDetailsAddressesService,
    LeEntityDetailsLicensesService,
    LeEntityDetailsBankAccountsService,
    LeEntityDetailsCommunicationsService,
    LeEntityDetailsSocialProfilesService,
  ],
})
export class LeEntityDetailsModule {}
