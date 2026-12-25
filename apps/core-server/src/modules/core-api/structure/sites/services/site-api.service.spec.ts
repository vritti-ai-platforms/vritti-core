import 'reflect-metadata';
import { SalesAreaDomainService } from '@domain/sales-organization/services/sales-area.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Test } from '@nestjs/testing';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import { InternalSupplierCodesGatewayService } from '@/modules/commerce-gateway/org-api/suppliers/services/internal-supplier-codes-gateway.service';
import { SiteService } from './site-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const SALES_AREA_ID = '019a0000-0000-7000-8000-0000000000a1';
const REG_TS = '019a0000-0000-7000-8000-000000000003';
const REG_KA = '019a0000-0000-7000-8000-000000000004';
const SITE_ID = '019a0000-0000-7000-8000-000000000005';

const HYDERABAD = {
  countryCode: 'IN',
  line1: '1 Main Rd',
  city: 'Hyderabad',
  region: 'Telangana',
  postalCode: '500001',
};

const registration = (id: string, jurisdictionName: string | null, isActive = true) => ({
  id,
  legalEntityId: LE_ID,
  jurisdictionName,
  registrationNumber: `${id}-number`,
  isActive,
});

const CREATE_DTO = {
  name: 'Kompally Warehouse',
  code: 'kom-wh',
  type: 'WAREHOUSE',
  timezone: 'Asia/Kolkata',
  legalEntityId: LE_ID,
  address: HYDERABAD,
};

describe('SiteService (tax registration rule)', () => {
  let service: SiteService;
  let sites: { create: jest.Mock; update: jest.Mock; findById: jest.Mock };
  let parties: { listRegistrations: jest.Mock };
  let codes: { assertSiteCodeFree: jest.Mock; setSiteCode: jest.Mock };
  let salesAreas: { findByIdInOrg: jest.Mock };

  beforeEach(async () => {
    sites = {
      create: jest.fn().mockResolvedValue({ id: SITE_ID }),
      update: jest.fn().mockResolvedValue({ success: true }),
      findById: jest.fn().mockResolvedValue({
        id: SITE_ID,
        organizationId: ORG_ID,
        code: 'kom-wh',
        legalEntityId: LE_ID,
        registrationId: null,
        address: HYDERABAD,
      }),
    };
    parties = { listRegistrations: jest.fn().mockResolvedValue([]) };
    codes = {
      assertSiteCodeFree: jest.fn().mockResolvedValue(undefined),
      setSiteCode: jest.fn().mockResolvedValue({ success: true }),
    };
    salesAreas = {
      findByIdInOrg: jest
        .fn()
        .mockResolvedValue({ id: SALES_AREA_ID, salesOrganizationName: 'Acme India', legalEntityId: LE_ID }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        SiteService,
        { provide: SiteDomainService, useValue: sites },
        { provide: UserRoleDomainService, useValue: {} },
        { provide: StructureReferencesGatewayService, useValue: {} },
        { provide: InternalSupplierCodesGatewayService, useValue: codes },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
        { provide: SalesAreaDomainService, useValue: salesAreas },
      ],
    }).compile();
    service = moduleRef.get(SiteService);
  });

  it('creates a site without a registration under a legal entity that holds none', async () => {
    await service.create(ORG_ID, CREATE_DTO as never);
    expect(sites.create).toHaveBeenCalled();
  });

  it('refuses a site without a registration while its legal entity holds an active one (400)', async () => {
    parties.listRegistrations.mockResolvedValue([registration(REG_TS, 'Telangana')]);
    await expect(service.create(ORG_ID, CREATE_DTO as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(sites.create).not.toHaveBeenCalled();
  });

  it("refuses a registration that isn't one of the legal entity's active ones (400)", async () => {
    parties.listRegistrations.mockResolvedValue([registration(REG_TS, 'Telangana', false)]);
    await expect(service.create(ORG_ID, { ...CREATE_DTO, registrationId: REG_TS } as never)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("refuses a registration of another region than the site's address (400)", async () => {
    parties.listRegistrations.mockResolvedValue([registration(REG_TS, 'Telangana'), registration(REG_KA, 'Karnataka')]);
    await expect(service.create(ORG_ID, { ...CREATE_DTO, registrationId: REG_KA } as never)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await service.create(ORG_ID, { ...CREATE_DTO, registrationId: REG_TS } as never);
    expect(sites.create).toHaveBeenCalledTimes(1);
  });

  it('asks for the registration at the next edit of a site whose legal entity was registered since', async () => {
    parties.listRegistrations.mockResolvedValue([registration(REG_TS, 'Telangana')]);
    await expect(service.update(SITE_ID, { name: 'Kompally DC' })).rejects.toBeInstanceOf(BadRequestException);
    await service.update(SITE_ID, { name: 'Kompally DC', registrationId: REG_TS });
    expect(sites.update).toHaveBeenCalledTimes(1);
  });

  it("gives the site's internal supplier a new code once the site has it, checking it is free first", async () => {
    await service.update(SITE_ID, { code: 'kom-dc' });
    expect(codes.assertSiteCodeFree).toHaveBeenCalledWith(ORG_ID, SITE_ID, 'kom-dc');
    expect(sites.update).toHaveBeenCalledTimes(1);
    expect(codes.setSiteCode).toHaveBeenCalledWith(ORG_ID, SITE_ID, 'kom-dc');
    expect(codes.assertSiteCodeFree.mock.invocationCallOrder[0]).toBeLessThan(sites.update.mock.invocationCallOrder[0]);
    expect(sites.update.mock.invocationCallOrder[0]).toBeLessThan(codes.setSiteCode.mock.invocationCallOrder[0]);
  });

  it('leaves the site unchanged when another supplier has the new code', async () => {
    codes.assertSiteCodeFree.mockRejectedValue(new BadRequestException('Code Taken'));
    await expect(service.update(SITE_ID, { code: 'sv-pharma' })).rejects.toBeInstanceOf(BadRequestException);
    expect(sites.update).not.toHaveBeenCalled();
    expect(codes.setSiteCode).not.toHaveBeenCalled();
  });

  it("asks commerce nothing when the code stays the site's", async () => {
    await service.update(SITE_ID, { code: 'kom-wh', name: 'Kompally DC' });
    expect(codes.assertSiteCodeFree).not.toHaveBeenCalled();
    expect(codes.setSiteCode).not.toHaveBeenCalled();
  });

  it("sets a internal supply sales area of the site's own legal entity", async () => {
    await service.update(SITE_ID, { internalSupplySalesAreaId: SALES_AREA_ID });
    expect(salesAreas.findByIdInOrg).toHaveBeenCalledWith(SALES_AREA_ID);
    expect(sites.update).toHaveBeenCalledWith(SITE_ID, { internalSupplySalesAreaId: SALES_AREA_ID });
  });

  it('refuses a internal supply sales area of another legal entity (400)', async () => {
    salesAreas.findByIdInOrg.mockResolvedValue({
      id: SALES_AREA_ID,
      salesOrganizationName: 'Other India',
      legalEntityId: 'le-2',
    });
    await expect(service.update(SITE_ID, { internalSupplySalesAreaId: SALES_AREA_ID })).rejects.toMatchObject({
      response: { label: 'Other Legal Entity' },
    });
    expect(sites.update).not.toHaveBeenCalled();
  });

  it('clears the internal supply sales area without looking one up', async () => {
    await service.update(SITE_ID, { internalSupplySalesAreaId: null });
    expect(salesAreas.findByIdInOrg).not.toHaveBeenCalled();
    expect(sites.update).toHaveBeenCalledWith(SITE_ID, { internalSupplySalesAreaId: null });
  });
});
