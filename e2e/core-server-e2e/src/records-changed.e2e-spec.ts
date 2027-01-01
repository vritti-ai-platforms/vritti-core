import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { AddStandardUomDocument } from '../../../apps/micro-apps/commerce-ma/src/gql/graphql';
import type { ChangedRecords } from './support/client';
import { newOrganization } from './support/organization';

const API = '/commerce-api/org/uom';
const gram = { kind: 'STANDARD', unCode: 'GRM' };

// Long enough for a message to cross NATS and a connection; a client told nothing has to wait it out
const settled = () => new Promise((resolve) => setTimeout(resolve, 500));
const typesOf = (told: ChangedRecords[]) => told.flatMap(({ records }) => records.map(({ type }) => type));

describe('What others change', () => {
  const open: { close: () => void }[] = [];
  const listening = async (user: { listen: () => Promise<{ told: ChangedRecords[]; close: () => void }> }) => {
    const connection = await user.listen();
    open.push(connection);
    return connection.told;
  };
  afterEach(() => {
    for (const connection of open.splice(0)) connection.close();
  });

  it('is told to the web and the mobile app of who may view it, and not to the session that changed it', async () => {
    const organization = await newOrganization();
    const writer = await (await organization.userWith(ORG_UOM.view, ORG_UOM.add)).web();
    const reader = await organization.userWith(ORG_UOM.view);
    const own = await listening(writer);
    const web = await listening(await reader.web());
    const mobile = await listening(await reader.mobile());

    await writer.post(API, gram);
    await settled();

    // Gram brings kilogram, which it is sized in
    expect(web).toEqual([
      {
        service: 'commerce',
        records: [expect.objectContaining({ type: 'UOM' }), expect.objectContaining({ type: 'UOM' })],
      },
    ]);
    expect(mobile).toEqual(web);
    expect(own).toEqual([]);
  });

  it('reaches the same person on their other device', async () => {
    const organization = await newOrganization();
    const user = await organization.userWith(ORG_UOM.view, ORG_UOM.add);
    const onWeb = await listening(await user.web());
    const phone = await user.mobile();

    await phone(AddStandardUomDocument, { unCode: 'GRM' });
    await settled();

    expect(typesOf(onWeb)).toEqual(['UOM', 'UOM']);
  });

  it('is not told to who may not view it, nor to another organization', async () => {
    const organization = await newOrganization();
    const writer = await (await organization.userWith(ORG_UOM.view, ORG_UOM.add)).web();
    const withoutIt = await listening(await (await organization.userWith(ORG_UOM.measures.view)).web());
    const outsider = await listening(await (await (await newOrganization()).userWith(ORG_UOM.view)).web());

    await writer.post(API, gram);
    await settled();

    expect(withoutIt).toEqual([]);
    expect(outsider).toEqual([]);
  });

  it('is not told when the change is refused', async () => {
    const organization = await newOrganization();
    const writer = await (await organization.userWith(ORG_UOM.view, ORG_UOM.add)).web();
    const reader = await listening(await (await organization.userWith(ORG_UOM.view)).web());

    const reply = await writer.post(API, { kind: 'STANDARD', unCode: 'NOPE' });
    await settled();

    expect(reply.status).toBeGreaterThanOrEqual(400);
    expect(reader).toEqual([]);
  });
});
