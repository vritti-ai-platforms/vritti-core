import { get, type IncomingMessage } from 'node:http';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import request, { type Response } from 'supertest';

const server = () => request(process.env.E2E_URL as string);

export interface Credentials {
  email: string;
  password: string;
  organizationId: string;
  subdomain: string;
}

// Signs a person in on the web, then sends the token, cookies and CSRF token a browser would
export async function signInOnWeb({ email, password, subdomain }: Credentials) {
  const host = `${subdomain}.vritti.test`;
  const cookies = new Map<string, string>();
  const keepCookies = (response: Response) => {
    for (const line of response.get('Set-Cookie') ?? []) {
      const [pair] = line.split(';');
      cookies.set(pair.slice(0, pair.indexOf('=')), pair);
    }
  };
  const csrf = await server().get('/csrf/token').set('Host', host);
  keepCookies(csrf);
  const browser = () => ({
    Host: host,
    Cookie: [...cookies.values()].join('; '),
    'x-csrf-token': csrf.body.csrfToken,
  });
  const login = await server().post('/auth/login').set(browser()).send({ email, password });
  if (!login.body.accessToken) throw new Error(`Web sign-in failed: ${login.status} ${login.text}`);
  keepCookies(login);

  let accessToken: string = login.body.accessToken;
  const signedIn = () => ({ ...browser(), Authorization: `Bearer ${accessToken}` });
  return {
    // Renews as another tab of the browser does: the cookie is replaced, and this one keeps its access token
    renewInAnotherTab: async () => {
      const renewal = await server().post('/auth/refresh-tokens').set(browser());
      if (!renewal.body.accessToken) throw new Error(`Renewal failed: ${renewal.status} ${renewal.text}`);
      keepCookies(renewal);
      return renewal.body.accessToken as string;
    },
    // Sends this access token from now on, beside the cookies there are
    takeAccessToken: (token: string) => {
      accessToken = token;
    },
    accessToken: () => accessToken,
    get: (path: string) => server().get(path).set(signedIn()),
    post: (path: string, body?: object) => server().post(path).set(signedIn()).send(body),
    patch: (path: string, body?: object) => server().patch(path).set(signedIn()).send(body),
    remove: (path: string) => server().del(path).set(signedIn()),
    listen: () => listen(signedIn()),
  };
}

export interface ChangedRecords {
  service: string;
  records: { type: string; id: string }[];
}

// Opens the connection a signed-in app keeps to the server, and collects the changed records it is told of
async function listen(headers: Record<string, string>) {
  const told: ChangedRecords[] = [];
  const states: { isAuthenticated: boolean }[] = [];
  const closing = new AbortController();
  // undici's fetch refuses a Host header, which names the organization here
  const { hostname, port } = new URL(process.env.E2E_URL as string);
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    get({ hostname, port, path: '/auth/status', headers, signal: closing.signal }, resolve).on('error', reject);
  });
  let text = '';
  const ready = new Promise<void>((resolve) => {
    response
      .on('error', () => undefined)
      .on('data', (chunk: Buffer) => {
        text += chunk.toString();
        const messages = text.split('\n\n');
        text = messages.pop() ?? '';
        for (const message of messages) {
          const event = /^event: (.*)$/m.exec(message)?.[1];
          if (event === 'auth-state') {
            states.push(JSON.parse(/^data: (.*)$/m.exec(message)?.[1] as string));
            resolve();
          }
          if (event === 'records-changed') told.push(JSON.parse(/^data: (.*)$/m.exec(message)?.[1] as string));
        }
      });
  });
  await ready;
  return { told, signedIn: () => states.at(-1)?.isAuthenticated, close: () => closing.abort() };
}

export interface GraphqlReply<TData> {
  data: TData | null;
  errors?: { message: string; extensions?: Record<string, unknown> }[];
}

// Signs a person in on the mobile app, then sends its GraphQL documents
export async function signInOnMobile({ email, password, organizationId, subdomain }: Credentials) {
  const host = `${subdomain}.vritti.test`;
  const login = await server().post('/auth/mobile/login').set('Host', host).send({ email, password, organizationId });
  if (!login.body.accessToken) throw new Error(`Mobile sign-in failed: ${login.status} ${login.text}`);

  const signedIn = { Host: host, Authorization: `Bearer ${login.body.accessToken}` };
  const send = async <TData, TVariables extends object>(
    document: TypedDocumentNode<TData, TVariables>,
    variables: TVariables,
  ): Promise<GraphqlReply<TData>> => {
    const reply = await server()
      .post('/mobile-graphql')
      .set(signedIn)
      .send({ query: print(document), variables });
    return reply.body;
  };
  return Object.assign(send, {
    listen: () => listen({ ...signedIn, 'X-Platform': 'ios' }),
    // Renews the session, while this keeps the access token from before
    renew: async () => {
      const renewal = await server()
        .post('/auth/mobile/refresh-tokens')
        .set('Host', host)
        .send({ refreshToken: login.body.refreshToken });
      if (!renewal.body.accessToken) throw new Error(`Renewal failed: ${renewal.status} ${renewal.text}`);
    },
  });
}

export type WebUser = Awaited<ReturnType<typeof signInOnWeb>>;
export type MobileUser = Awaited<ReturnType<typeof signInOnMobile>>;
