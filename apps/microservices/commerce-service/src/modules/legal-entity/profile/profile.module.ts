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
import { LeProfileAddressesController } from './addresses/profile-addresses.controller';
import { LeProfileAddressesService } from './addresses/services/profile-addresses.service';
import { LeProfileBankAccountsController } from './bank-accounts/profile-bank-accounts.controller';
import { LeProfileBankAccountsService } from './bank-accounts/services/profile-bank-accounts.service';
import { LeProfileCommunicationsController } from './communications/profile-communications.controller';
import { LeProfileCommunicationsService } from './communications/services/profile-communications.service';
import { LeProfileContactsController } from './contacts/profile-contacts.controller';
import { LeProfileContactsService } from './contacts/services/profile-contacts.service';
import { LeProfileIdentifiersController } from './identifiers/profile-identifiers.controller';
import { LeProfileIdentifiersService } from './identifiers/services/profile-identifiers.service';
import { LeProfileLicensesController } from './licenses/profile-licenses.controller';
import { LeProfileLicensesService } from './licenses/services/profile-licenses.service';
import { LeProfileRegistrationsController } from './registrations/profile-registrations.controller';
import { LeProfileRegistrationsService } from './registrations/services/profile-registrations.service';
import { LeProfileController } from './root/profile.controller';
import { LeProfileService } from './root/services/profile.service';
import { LeProfileSocialProfilesController } from './social-profiles/profile-social-profiles.controller';
import { LeProfileSocialProfilesService } from './social-profiles/services/profile-social-profiles.service';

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
    LeProfileController,
    LeProfileContactsController,
    LeProfileRegistrationsController,
    LeProfileIdentifiersController,
    LeProfileAddressesController,
    LeProfileLicensesController,
    LeProfileBankAccountsController,
    LeProfileCommunicationsController,
    LeProfileSocialProfilesController,
  ],
  providers: [
    // Root
    LeProfileService,
    // Sub-resources
    LeProfileContactsService,
    LeProfileRegistrationsService,
    LeProfileIdentifiersService,
    LeProfileAddressesService,
    LeProfileLicensesService,
    LeProfileBankAccountsService,
    LeProfileCommunicationsService,
    LeProfileSocialProfilesService,
  ],
})
export class LeProfileModule {}
