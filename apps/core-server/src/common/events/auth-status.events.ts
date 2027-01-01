export const AUTH_STATUS_EVENTS = {
  SESSION_REVOKED: 'auth-status.session-revoked',
  OTHER_SESSIONS_REVOKED: 'auth-status.other-sessions-revoked',
  USER_UPDATED: 'auth-status.user-updated',
  SITE_UPDATED: 'auth-status.site-updated',
  LEGAL_ENTITY_UPDATED: 'auth-status.legal-entity-updated',
  PURCHASING_ORG_UPDATED: 'auth-status.purchasing-org-updated',
  SALES_ORG_UPDATED: 'auth-status.sales-org-updated',
  ORG_UPDATED: 'auth-status.org-updated',
};

export class SessionRevokedEvent {
  constructor(
    public readonly userId: string,
    public readonly sessionId?: string, // undefined = all sessions for this user
  ) {}
}

export class OtherSessionsRevokedEvent {
  constructor(
    public readonly userId: string,
    public readonly keptSessionId: string,
  ) {}
}

export class UserUpdatedEvent {
  constructor(public readonly userId: string) {}
}

export class SiteUpdatedEvent {
  constructor(public readonly siteId: string) {}
}

export class LegalEntityUpdatedEvent {
  constructor(
    public readonly legalEntityId: string,
    public readonly orgId: string,
  ) {}
}

export class PurchasingOrgUpdatedEvent {
  constructor(
    public readonly purchasingOrgId: string,
    public readonly orgId: string,
  ) {}
}

export class SalesOrgUpdatedEvent {
  constructor(
    public readonly salesOrgId: string,
    public readonly orgId: string,
  ) {}
}

export class OrgUpdatedEvent {
  constructor(public readonly orgId: string) {}
}
