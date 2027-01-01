import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import {
  AddStandardUomDocument,
  CreateUomDocument,
  CreateUomMeasureDocument,
  DeleteUomDocument,
  DeleteUomMeasureDocument,
  UomMeasuresDocument,
  UomsDocument,
  UpdateUomDocument,
  UpdateUomMeasureDocument,
} from '../../../apps/micro-apps/commerce-ma/src/gql/graphql';
import type { MobileUser, WebUser } from './support/client';
import { newOrganization } from './support/organization';

const EVERYTHING = [
  ORG_UOM.view,
  ORG_UOM.add,
  ORG_UOM.edit,
  ORG_UOM.delete,
  ORG_UOM.measures.view,
  ORG_UOM.measures.add,
  ORG_UOM.measures.edit,
  ORG_UOM.measures.delete,
  ORG_UOM.activity.view,
];
const API = '/commerce-api/org/uom';
const maund = { name: 'Maund', symbol: 'md', uomQty: 1, baseUomQty: 40, decimals: 3 };
const hardness = { name: 'Hardness', mainUnit: { name: 'Shore', symbol: 'Sh', decimals: 0 } };

// What was there before the request a test is about
interface Existing {
  gramId: string;
  // A measure of the organization's own, with no units left in it
  emptyMeasureId: string;
}

// An organization with gram and an empty measure, and a user holding only `allowed`
async function organizationWith(...allowed: string[]) {
  const organization = await newOrganization();
  const admin = await (await organization.userWith(...EVERYTHING)).web();
  const gram = await admin.post(API, { kind: 'STANDARD', unCode: 'GRM' });
  const grit = await admin.post(`${API}/measures`, {
    name: 'Grit',
    mainUnit: { name: 'Mesh', symbol: 'mesh', decimals: 0 },
  });
  const units = await admin.get(`${API}/measures/${grit.body.data.key}/units/table`);
  await admin.remove(`${API}/${units.body.result[0].id}`);
  const existing: Existing = { gramId: gram.body.data.id, emptyMeasureId: grit.body.data.key };
  return { existing, user: await organization.userWith(...allowed) };
}

const without = (code: string) => EVERYTHING.filter((other) => other !== code);

describe('Units on the web', () => {
  const routes: [string, string, number, (web: WebUser, existing: Existing) => ReturnType<WebUser['get']>][] = [
    ['adds a unit', ORG_UOM.add, 201, (web) => web.post(API, { kind: 'MEASURE', measure: 'WEIGHT', ...maund })],
    ['changes a unit', ORG_UOM.edit, 200, (web, { gramId }) => web.patch(`${API}/${gramId}`, { decimals: 1 })],
    ['removes a unit', ORG_UOM.delete, 200, (web, { gramId }) => web.remove(`${API}/${gramId}`)],
    ["shows a measure's units", ORG_UOM.view, 200, (web) => web.get(`${API}/measures/WEIGHT/units/table`)],
    ['shows the packing units', ORG_UOM.view, 200, (web) => web.get(`${API}/packing-units/table`)],
    ['adds a measure', ORG_UOM.measures.add, 201, (web) => web.post(`${API}/measures`, hardness)],
    [
      'renames a measure',
      ORG_UOM.measures.edit,
      200,
      (web, { emptyMeasureId }) => web.patch(`${API}/measures/${emptyMeasureId}`, { name: 'Roughness' }),
    ],
    [
      'removes a measure',
      ORG_UOM.measures.delete,
      200,
      (web, { emptyMeasureId }) => web.remove(`${API}/measures/${emptyMeasureId}`),
    ],
    ['shows a measure', ORG_UOM.measures.view, 200, (web) => web.get(`${API}/measures/WEIGHT`)],
    ['lists the measures', ORG_UOM.measures.view, 200, (web) => web.get(`${API}/measures?search=weight`)],
    ['shows the activity', ORG_UOM.activity.view, 200, (web) => web.get(`${API}/activities`)],
    [
      'shows the activity calendar',
      ORG_UOM.activity.view,
      200,
      (web) => web.get(`${API}/activities/calendar?timeZone=Asia/Kolkata`),
    ],
  ];

  it.each(routes)('%s for a user who may (%s)', async (_, code, status, request) => {
    const { existing, user } = await organizationWith(code);

    const reply = await request(await user.web(), existing);

    expect([reply.status, reply.body.detail]).toEqual([status, undefined]);
  });

  it('refuses a user who may do everything else', async () => {
    const { user } = await organizationWith(...without(ORG_UOM.add));
    const web = await user.web();

    const reply = await web.post(API, { kind: 'MEASURE', measure: 'WEIGHT', ...maund });

    expect(reply.status).toBe(403);
  });

  it('shows a refusal on the field it is about', async () => {
    const { user } = await organizationWith(ORG_UOM.add);
    const web = await user.web();

    const reply = await web.post(API, { kind: 'MEASURE', measure: 'WEIGHT', ...maund, symbol: 'pc' });

    expect(reply.status).toBe(409);
    expect(reply.body).toMatchObject({ label: 'Symbol Taken', errors: [{ field: 'symbol' }] });
  });
});

it.each([
  ['no kind', { unCode: 'GRM' }],
  ['a kind there is none of', { kind: 'OTHER', unCode: 'GRM' }],
])('refuses to add a unit of %s', async (_, unit) => {
  const { user } = await organizationWith(ORG_UOM.add);
  const web = await user.web();

  const reply = await web.post(API, unit);

  expect(reply.status).toBe(400);
});

it('adds a packing unit', async () => {
  const { user } = await organizationWith(ORG_UOM.add);
  const web = await user.web();

  const reply = await web.post(API, { kind: 'PACKING', name: 'Respule', symbol: 'resp', decimals: 0 });

  expect([reply.status, reply.body.detail]).toEqual([201, undefined]);
});

describe('Units in the mobile app', () => {
  const operations: [string, string, (mobile: MobileUser, existing: Existing) => ReturnType<MobileUser>][] = [
    ['adds a listed unit', ORG_UOM.add, (mobile) => mobile(AddStandardUomDocument, { unCode: 'TNE' })],
    [
      'adds an own unit',
      ORG_UOM.add,
      (mobile) => mobile(CreateUomDocument, { input: { measure: 'WEIGHT', ...maund } }),
    ],
    [
      'removes a unit',
      ORG_UOM.delete,
      (mobile, { gramId }) => mobile(DeleteUomDocument, { id: gramId, measure: 'WEIGHT' }),
    ],
    ['lists the units', ORG_UOM.view, (mobile) => mobile(UomsDocument, { measure: 'WEIGHT' })],
    [
      'changes a unit',
      ORG_UOM.edit,
      (mobile, { gramId }) => mobile(UpdateUomDocument, { id: gramId, input: { decimals: 1 } }),
    ],
    ['adds a measure', ORG_UOM.measures.add, (mobile) => mobile(CreateUomMeasureDocument, { input: hardness })],
    [
      'renames a measure',
      ORG_UOM.measures.edit,
      (mobile, { emptyMeasureId }) =>
        mobile(UpdateUomMeasureDocument, { id: emptyMeasureId, input: { name: 'Roughness' } }),
    ],
    [
      'removes a measure',
      ORG_UOM.measures.delete,
      (mobile, { emptyMeasureId }) => mobile(DeleteUomMeasureDocument, { id: emptyMeasureId }),
    ],
    ['lists the measures', ORG_UOM.measures.view, (mobile) => mobile(UomMeasuresDocument, {})],
  ];

  it.each(operations)('%s for a user who may (%s)', async (_, code, request) => {
    const { existing, user } = await organizationWith(code);

    const reply = await request(await user.mobile(), existing);

    expect(reply.errors).toBeUndefined();
    expect(reply.data).toBeTruthy();
  });

  it('returns the unit, the one it is sized in and its measure after adding and removing it', async () => {
    const { user } = await organizationWith(ORG_UOM.add, ORG_UOM.delete);
    const mobile = await user.mobile();

    // Millilitre brings litre, which it is sized in
    const added = (await mobile(AddStandardUomDocument, { unCode: 'MLT' })).data?.addStandardUom;
    const removed = (await mobile(DeleteUomDocument, { id: `${added?.unit?.id}`, measure: 'VOLUME' })).data?.deleteUom;

    expect(added).toMatchObject({
      unit: { unCode: 'MLT', isOn: true },
      baseUnit: { unCode: 'LTR', isOn: true },
      measure: { key: 'VOLUME', unitsOn: 2 },
    });
    expect(removed).toMatchObject({
      unit: { unCode: 'MLT', id: null, isOn: false },
      measure: { key: 'VOLUME', unitsOn: 1 },
    });
  });

  it('returns a packing unit without a measure, and nothing once it is removed', async () => {
    const { user } = await organizationWith(ORG_UOM.add, ORG_UOM.delete);
    const mobile = await user.mobile();

    const added = (await mobile(CreateUomDocument, { input: { name: 'Respule', symbol: 'resp', decimals: 0 } })).data;
    const removed = (await mobile(DeleteUomDocument, { id: `${added?.createUom.unit?.id}` })).data;

    expect(added?.createUom).toMatchObject({ unit: { name: 'Respule', isOn: true }, baseUnit: null, measure: null });
    expect(removed?.deleteUom).toMatchObject({ unit: null, baseUnit: null, measure: null });
  });

  it('refuses a user who may do everything else', async () => {
    const { user } = await organizationWith(...without(ORG_UOM.add));
    const mobile = await user.mobile();

    const reply = await mobile(CreateUomDocument, { input: { measure: 'WEIGHT', ...maund } });

    expect(reply.errors).toMatchObject([{ extensions: { code: 'FORBIDDEN' } }]);
  });
});

it('refuses a request from someone who is not signed in', async () => {
  const reply = await fetch(`${process.env.E2E_URL}${API}/measures`);

  expect(reply.status).toBe(401);
});
