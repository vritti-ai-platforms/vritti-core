import 'reflect-metadata';
import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Test } from '@nestjs/testing';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import { SalesOrganizationService } from './sales-organization-api.service';

const SO_ID = '019a0000-0000-7000-8000-000000000003';
const CHANNEL_ID = '019a0000-0000-7000-8000-000000000005';
const SITE_ID = '019a0000-0000-7000-8000-000000000006';

const registration = (jurisdictionName: string | null, isActive = true) => ({
  id: `reg-${jurisdictionName}`,
  registrationNumber: 'REG',
  jurisdictionName,
  isActive,
});

describe('SalesOrganizationService (delivering sites)', () => {
  let service: SalesOrganizationService;
  let salesOrganizations: Record<string, jest.Mock>;
  let parties: { listRegistrations: jest.Mock };

  beforeEach(async () => {
    salesOrganizations = {
      requireExisting: jest
        .fn()
        .mockResolvedValue({ id: SO_ID, organizationId: 'org', legalEntityId: 'le', name: 'Sanjeevani India' }),
      requireSiteInOrg: jest.fn().mockResolvedValue({
        id: SITE_ID,
        name: 'Kondapur Outlet',
        address: { countryCode: 'IN', line1: '1 Main Road', region: 'Telangana' },
      }),
      addDeliveringSite: jest.fn().mockResolvedValue({ success: true }),
    };
    parties = { listRegistrations: jest.fn().mockResolvedValue([]) };
    const moduleRef = await Test.createTestingModule({
      providers: [
        SalesOrganizationService,
        { provide: SalesOrganizationDomainService, useValue: salesOrganizations },
        { provide: SalesAreaDomainService, useValue: {} },
        { provide: UserRoleDomainService, useValue: {} },
        { provide: CatalogDomainService, useValue: {} },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
        { provide: StructureReferencesGatewayService, useValue: {} },
      ],
    }).compile();
    service = moduleRef.get(SalesOrganizationService);
  });

  it('adds a site in a region the legal entity is registered in', async () => {
    parties.listRegistrations.mockResolvedValue([registration('Telangana')]);
    await service.addDeliveringSite(SO_ID, CHANNEL_ID, { siteId: SITE_ID });
    expect(salesOrganizations.addDeliveringSite).toHaveBeenCalledTimes(1);
  });

  it('adds any site while the legal entity holds a registration covering the whole country', async () => {
    parties.listRegistrations.mockResolvedValue([registration(null)]);
    await service.addDeliveringSite(SO_ID, CHANNEL_ID, { siteId: SITE_ID });
    expect(salesOrganizations.addDeliveringSite).toHaveBeenCalledTimes(1);
  });

  it('adds any site while the legal entity holds no registration', async () => {
    await service.addDeliveringSite(SO_ID, CHANNEL_ID, { siteId: SITE_ID });
    expect(salesOrganizations.addDeliveringSite).toHaveBeenCalledTimes(1);
  });

  it('refuses a site outside every active registration of the legal entity (400)', async () => {
    parties.listRegistrations.mockResolvedValue([registration('Karnataka'), registration('Telangana', false)]);
    await expect(service.addDeliveringSite(SO_ID, CHANNEL_ID, { siteId: SITE_ID })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(salesOrganizations.addDeliveringSite).not.toHaveBeenCalled();
  });
});
