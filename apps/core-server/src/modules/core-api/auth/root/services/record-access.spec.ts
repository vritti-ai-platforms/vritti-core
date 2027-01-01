import type { ChangedRecord } from '@vritti/platform/activity';
import type { AuthResponseDto } from '../dto/response/auth-response.dto';
import { mayViewRecord, recordAccessOf } from './record-access';

const feature = (code: string, permissions: string[], more: object = {}) => ({
  code,
  permissions,
  locked: false,
  lockedPermissions: [],
  ...more,
});
const accessOf = (state: object) => recordAccessOf(state as AuthResponseDto);

const unit: ChangedRecord = {
  type: 'UOM',
  id: 'gram',
  siteId: null,
  legalEntityId: null,
  purchasingOrganizationId: null,
};
const purchase: ChangedRecord = {
  type: 'PURCHASE',
  id: 'p1',
  siteId: 'medchal',
  legalEntityId: null,
  purchasingOrganizationId: 'central',
};

describe('mayViewRecord', () => {
  const sees = { featuresBySiteId: { medchal: [feature('purchases', ['view'])] } };

  it('shows a record to who may view it at its site or in its purchasing organization', () => {
    const buyer = { featuresByPurchasingOrgId: { central: [feature('purchases', ['view'])] } };

    expect(mayViewRecord(accessOf(sees), 'purchases.view', purchase)).toBe(true);
    expect(mayViewRecord(accessOf(buyer), 'purchases.view', purchase)).toBe(true);
  });

  it('hides it from another site, and from who may not view it there', () => {
    const elsewhere = { featuresBySiteId: { ameerpet: [feature('purchases', ['view'])] } };
    const withoutIt = { featuresBySiteId: { medchal: [feature('goods-receipts', ['view'])] } };

    expect(mayViewRecord(accessOf(elsewhere), 'purchases.view', purchase)).toBe(false);
    expect(mayViewRecord(accessOf(withoutIt), 'purchases.view', purchase)).toBe(false);
  });

  it("shows the organization's own record in any workspace that grants it", () => {
    expect(mayViewRecord(accessOf({ orgFeatures: [feature('uom', ['view'])] }), 'uom.view', unit)).toBe(true);
    expect(mayViewRecord(accessOf({ featuresByLeId: { company: [feature('uom', ['view'])] } }), 'uom.view', unit)).toBe(
      true,
    );
    expect(mayViewRecord(accessOf(sees), 'uom.view', unit)).toBe(false);
  });

  it('tells units and measures apart, and leaves out what the plan locks', () => {
    const units = accessOf({ orgFeatures: [feature('uom', ['view'])] });
    const lockedFeature = accessOf({ orgFeatures: [feature('uom', ['view'], { locked: true })] });
    const lockedPermission = accessOf({
      orgFeatures: [feature('uom', ['view'], { lockedPermissions: [{ code: 'view' }] })],
    });

    expect(mayViewRecord(units, 'uom.measures.view', { ...unit, type: 'UOM_MEASURE' })).toBe(false);
    expect(mayViewRecord(lockedFeature, 'uom.view', unit)).toBe(false);
    expect(mayViewRecord(lockedPermission, 'uom.view', unit)).toBe(false);
  });
});
