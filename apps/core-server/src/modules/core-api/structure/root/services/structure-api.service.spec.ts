import 'reflect-metadata';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { DistributionChannelDomainService } from '@domain/organization/services/distribution-channel.service';
import { DivisionDomainService } from '@domain/organization/services/division.service';
import { OrganizationDomainService } from '@domain/organization/services/organization.service';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Test } from '@nestjs/testing';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureService } from './structure-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const LE_2_ID = '019a0000-0000-7000-8000-000000000003';

describe('StructureService (legal entity trade names)', () => {
  let service: StructureService;
  let legalEntities: { listByOrg: jest.Mock };
  let parties: { listTradeNames: jest.Mock; listAllRegistrations: jest.Mock };

  beforeEach(async () => {
    legalEntities = { listByOrg: jest.fn().mockResolvedValue([{ id: LE_ID, name: 'Acme Retail Private Limited' }]) };
    parties = {
      listTradeNames: jest.fn().mockResolvedValue([{ legalEntityId: LE_ID, tradeName: 'Acme Retail' }]),
      listAllRegistrations: jest.fn().mockResolvedValue([]),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StructureService,
        {
          provide: OrganizationDomainService,
          useValue: { getById: jest.fn().mockResolvedValue({ id: ORG_ID, name: 'Acme', subdomain: 'acme' }) },
        },
        { provide: LegalEntityDomainService, useValue: legalEntities },
        { provide: SiteDomainService, useValue: { findByOrg: jest.fn().mockResolvedValue([]) } },
        {
          provide: PurchasingOrganizationDomainService,
          useValue: {
            findByOrg: jest.fn().mockResolvedValue([]),
            findMembershipsByOrg: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: SalesOrganizationDomainService,
          useValue: {
            findByOrg: jest.fn().mockResolvedValue([]),
            findDivisionAssignmentsByOrg: jest.fn().mockResolvedValue([]),
            findChannelAssignmentsByOrg: jest.fn().mockResolvedValue([]),
            findDeliveringSitesByOrg: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: SalesAreaDomainService,
          useValue: {
            findByOrg: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: DivisionDomainService, useValue: { findByOrg: jest.fn().mockResolvedValue([]) } },
        { provide: DistributionChannelDomainService, useValue: { findByOrg: jest.fn().mockResolvedValue([]) } },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
      ],
    }).compile();
    service = moduleRef.get(StructureService);
  });

  it("gives each legal entity its party's trade name", async () => {
    const structure = await service.getStructure(ORG_ID);

    expect(structure.legalEntities).toEqual([
      { id: LE_ID, name: 'Acme Retail Private Limited', tradeName: 'Acme Retail' },
    ]);
  });

  it('refuses the structure, naming the legal entity, when one has no party', async () => {
    legalEntities.listByOrg.mockResolvedValue([
      { id: LE_ID, name: 'Acme Retail Private Limited' },
      { id: LE_2_ID, name: 'Acme Wholesale Limited' },
    ]);

    const structure = service.getStructure(ORG_ID);

    await expect(structure).rejects.toBeInstanceOf(InternalServerErrorException);
    await expect(structure).rejects.toMatchObject({
      response: { detail: `Legal entity "Acme Wholesale Limited" (${LE_2_ID}) has no party.` },
    });
  });
});
