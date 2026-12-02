import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { PartyBankAccountsDomainModule } from '@domain/party-bank-accounts/party-bank-accounts.module';
import { PartyCommunicationsDomainModule } from '@domain/party-communications/party-communications.module';
import { PartyIdentifiersDomainModule } from '@domain/party-identifiers/party-identifiers.module';
import { PartyLicensesDomainModule } from '@domain/party-licenses/party-licenses.module';
import { PartyRelationshipsDomainModule } from '@domain/party-relationships/party-relationships.module';
import { PartySocialProfilesDomainModule } from '@domain/party-social-profiles/party-social-profiles.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { WishlistDomainModule } from '@domain/wishlist/wishlist.module';
import { Module } from '@nestjs/common';
import { PeopleAddressesController } from './addresses/people-addresses.controller';
import { PeopleBankAccountsController } from './bank-accounts/people-bank-accounts.controller';
import { PeopleBankAccountsService } from './bank-accounts/services/people-bank-accounts.service';
import { PeopleCommunicationsController } from './communications/people-communications.controller';
import { PeopleCompaniesController } from './companies/people-companies.controller';
import { PeopleIdentifiersController } from './identifiers/people-identifiers.controller';
import { PeopleLicensesController } from './licenses/people-licenses.controller';
import { PeopleRegistrationsController } from './registrations/people-registrations.controller';
import { PeopleController } from './root/people.controller';
import { PeopleService } from './root/services/people-root.service';
import { PeopleShopperController } from './shopper/people-shopper.controller';
import { PeopleSocialProfilesController } from './social-profiles/people-social-profiles.controller';

@Module({
  imports: [
    PartiesDomainModule,
    PartyIdentifiersDomainModule,
    PartyRelationshipsDomainModule,
    PartyAddressesDomainModule,
    PartyBankAccountsDomainModule,
    PartyLicensesDomainModule,
    PartyCommunicationsDomainModule,
    PartySocialProfilesDomainModule,
    SupplierLeEnrollmentsDomainModule,
    WishlistDomainModule,
  ],
  controllers: [
    PeopleController,
    PeopleIdentifiersController,
    PeopleCompaniesController,
    PeopleAddressesController,
    PeopleRegistrationsController,
    PeopleLicensesController,
    PeopleBankAccountsController,
    PeopleCommunicationsController,
    PeopleSocialProfilesController,
    PeopleShopperController,
  ],
  providers: [PeopleService, PeopleBankAccountsService],
})
export class OrgPeopleModule {}
