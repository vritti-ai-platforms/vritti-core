import { API_SURFACES, BUCKET_BY_SURFACE, type PlatformBucket } from '@vritti/platform/licensing';
import type { FastifyRequest } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import type {
  GrantSource,
  PermissionContext,
} from '@/modules/domain/user-permissions/services/user-permissions.service';

export interface PermissionCaller {
  orgId: string;
  ctx: PermissionContext;
  bucket: PlatformBucket;
  source: GrantSource;
}

// Who is asking, in which workspace and from which surface — or null when the request carries no grants (no
// organization, a principal that is neither a session nor an app, or an app of an unrecognised type)
export function resolvePermissionCaller(auth: FastifyRequest['auth']): PermissionCaller | null {
  const orgId = auth?.organizationId;
  if (!orgId || (auth?.kind !== 'session' && auth?.kind !== 'app')) return null;

  // Workspace context by precedence: SITE > SALES_ORG > PURCHASING_ORG > LE > ORG (no context header = org workspace)
  const ctx: PermissionContext = auth.siteId
    ? { scope: 'SITE', id: auth.siteId }
    : auth.salesOrganizationId
      ? { scope: 'SALES_ORG', id: auth.salesOrganizationId }
      : auth.purchasingOrganizationId
        ? { scope: 'PURCHASING_ORG', id: auth.purchasingOrganizationId }
        : auth.legalEntityId
          ? { scope: 'LE', id: auth.legalEntityId }
          : { scope: 'ORG', id: orgId };

  const bucket = requestPlatform(auth);
  if (!bucket) return null;

  const source: GrantSource =
    auth.kind === 'app'
      ? { kind: 'app', appId: auth.appId, grants: auth.permissions ?? {} }
      : { kind: 'user', userId: auth.userId };

  return { orgId, ctx, bucket, source };
}

// The platform a request comes through, which picks its feature set: an app credential the bucket of its own surface
// (GRAPHQL → graphql, HTTP → http), a mobile session the mobile app, any other session the web; null for an app of an
// unrecognised type or a principal that is neither
export function requestPlatform(auth: FastifyRequest['auth']): PlatformBucket | null {
  if (auth?.kind === 'app') {
    const surface = API_SURFACES.find((s) => s === auth.appType);
    return surface ? BUCKET_BY_SURFACE[surface] : null;
  }
  if (auth?.kind === 'session') return auth.sessionType === SessionTypeValues.MOBILE ? 'mobile' : 'web';
  return null;
}

// Who a request's NATS headers name and through which platform: a session's user on the web or the mobile app, with the
// session, an AI client's user (an OAuth token acting for them) on ai, an app on its own API (graphql, http); empty for
// anything else
export function requestCaller(auth: FastifyRequest['auth']): {
  userId: string;
  appId: string;
  platform: string;
  sessionId: string;
} {
  const nobody = { userId: '', appId: '', platform: '', sessionId: '' };
  if (auth?.kind === 'session') {
    return { ...nobody, userId: auth.userId, platform: requestPlatform(auth) ?? '', sessionId: auth.sessionId };
  }
  if (auth?.kind === 'app') return { ...nobody, appId: auth.appId, platform: requestPlatform(auth) ?? '' };
  if (auth?.kind === 'oauth' && auth.userId) return { ...nobody, userId: auth.userId, platform: 'ai' };
  return nobody;
}
