import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { newOrganization } from './support/organization';

const SESSIONS = '/account/security/sessions';

// Tokens carry the second they were issued in, so a renewal within the same second gives the same one again
const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1_100));

const newUser = async () => (await newOrganization()).userWith(ORG_UOM.view, ORG_UOM.measures.view);

describe('A session renewed in another tab', () => {
  it('still takes the access token from before', async () => {
    const web = await (await newUser()).web();
    await nextSecond();

    expect(await web.renewInAnotherTab()).not.toBe(web.accessToken());

    expect((await web.get(SESSIONS)).status).toBe(200);
  });

  it('is signed out with that token', async () => {
    const web = await (await newUser()).web();
    await nextSecond();
    await web.renewInAnotherTab();

    expect((await web.post('/auth/logout')).status).toBeLessThan(300);

    await expect(web.renewInAnotherTab()).rejects.toThrow('401');
  });

  it('is the one kept when that token signs out the other devices', async () => {
    const user = await newUser();
    const web = await user.web();
    const other = await user.web();
    await nextSecond();
    await web.renewInAnotherTab();

    expect((await web.get(SESSIONS)).body).toEqual([
      expect.objectContaining({ isCurrent: true }),
      expect.objectContaining({ isCurrent: false }),
    ]);
    expect((await web.post(`${SESSIONS}/revoke-all`)).status).toBe(200);

    await expect(other.renewInAnotherTab()).rejects.toThrow('401');
    await expect(web.renewInAnotherTab()).resolves.toBeDefined();
  });
});

it('tells the other devices they are signed out, and not the one that asked', async () => {
  const user = await newUser();
  const web = await user.web();
  const asking = await web.listen();
  const otherBrowser = await (await user.web()).listen();
  const phone = await (await user.mobile()).listen();

  expect((await web.post(`${SESSIONS}/revoke-all`)).status).toBe(200);
  // Long enough for a message to cross a connection; the one told nothing has to wait it out
  await new Promise((resolve) => setTimeout(resolve, 500));
  for (const connection of [asking, otherBrowser, phone]) connection.close();

  expect([otherBrowser.signedIn(), phone.signedIn()]).toEqual([false, false]);
  expect(asking.signedIn()).toBe(true);
});

it("refuses an access token beside another session's cookie", async () => {
  const user = await newUser();
  const web = await user.web();
  const other = await user.web();

  web.takeAccessToken(other.accessToken());

  expect((await web.get(SESSIONS)).status).toBe(401);
});

it('keeps the mobile app signed in when it connects with the token from just before a renewal', async () => {
  const mobile = await (await newUser()).mobile();
  await nextSecond();
  await mobile.renew();

  const connection = await mobile.listen();
  connection.close();

  expect(connection.signedIn()).toBe(true);
});
