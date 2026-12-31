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

  const signedIn = () => ({ ...browser(), Authorization: `Bearer ${login.body.accessToken}` });
  return {
    get: (path: string) => server().get(path).set(signedIn()),
    post: (path: string, body?: object) => server().post(path).set(signedIn()).send(body),
    patch: (path: string, body?: object) => server().patch(path).set(signedIn()).send(body),
    remove: (path: string) => server().del(path).set(signedIn()),
  };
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

  return async <TData, TVariables extends object>(
    document: TypedDocumentNode<TData, TVariables>,
    variables: TVariables,
  ): Promise<GraphqlReply<TData>> => {
    const reply = await server()
      .post('/mobile-graphql')
      .set({ Host: host, Authorization: `Bearer ${login.body.accessToken}` })
      .send({ query: print(document), variables });
    return reply.body;
  };
}

export type WebUser = Awaited<ReturnType<typeof signInOnWeb>>;
export type MobileUser = Awaited<ReturnType<typeof signInOnMobile>>;
