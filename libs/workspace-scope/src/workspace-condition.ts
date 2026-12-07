import { WORKSPACE_ROLES, type WorkspaceRole, WorkspaceRoleValues } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import { LE_GUC, ORG_GUC, PURCHASING_ORG_GUC, SITE_GROUP_GUC, SITE_GUC, SITE_SET_WORKSPACE } from './settings';

export type WorkspaceCondition = { sql: string; byRole: Record<WorkspaceRole, string> };

type WorkspaceBranch = { roles: WorkspaceRole[]; when: string; condition: string; comment?: string };

// Answers for a site workspace
export const forSite = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.SITE],
  when: `${SITE_GUC} is not null`,
  condition,
  comment,
});

// Answers for a site group and a purchasing org alike, both being sets of sites
export const forSiteSets = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.PURCHASING_ORG, WorkspaceRoleValues.SITE_GROUP],
  when: SITE_SET_WORKSPACE,
  condition,
  comment,
});

// Answers for a purchasing org workspace alone
export const forPurchasingOrg = (condition: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.PURCHASING_ORG],
  when: `${PURCHASING_ORG_GUC} is not null`,
  condition,
});

// Answers for a site group workspace alone
export const forSiteGroup = (condition: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.SITE_GROUP],
  when: `${SITE_GROUP_GUC} is not null`,
  condition,
});

// Answers for a legal entity workspace
export const forLegalEntity = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.LEGAL_ENTITY],
  when: `${LE_GUC} is not null`,
  condition,
  comment,
});

// Answers for the organization workspace
export const forOrg = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.ORG],
  when: `${ORG_GUC} is not null`,
  condition,
  comment,
});

// Builds a condition that takes the branch of the request's workspace — as one CASE and as each role's own branch
export const byWorkspace = (branches: WorkspaceBranch[]): WorkspaceCondition => {
  const sql = `
  case
${branches.map((branch) => `${branch.comment ? `    -- ${branch.comment}\n` : ''}    when ${branch.when} then ${branch.condition}`).join('\n')}
    else false
  end`;
  const byRole = Object.fromEntries(
    WORKSPACE_ROLES.map((role) => [role, branches.find((branch) => branch.roles.includes(role))?.condition ?? 'false']),
  ) as Record<WorkspaceRole, string>;
  return { sql, byRole };
};

// Combines workspace conditions and plain SQL into one condition, as a whole and role by role
export const combineConditions = (
  combine: (...conditions: string[]) => string,
  ...conditions: (WorkspaceCondition | string)[]
): WorkspaceCondition => {
  const sqlOf = (condition: WorkspaceCondition | string, role?: WorkspaceRole) =>
    typeof condition === 'string' ? condition : role ? condition.byRole[role] : condition.sql;
  return {
    sql: combine(...conditions.map((condition) => sqlOf(condition))),
    byRole: Object.fromEntries(
      WORKSPACE_ROLES.map((role) => [role, combine(...conditions.map((condition) => sqlOf(condition, role)))]),
    ) as Record<WorkspaceRole, string>,
  };
};

const ROLE_POLICY_SUFFIX: Record<WorkspaceRole, string> = {
  [WorkspaceRoleValues.SITE]: 'site',
  [WorkspaceRoleValues.PURCHASING_ORG]: 'po',
  [WorkspaceRoleValues.SITE_GROUP]: 'sg',
  [WorkspaceRoleValues.LEGAL_ENTITY]: 'le',
  [WorkspaceRoleValues.ORG]: 'org',
};

// Builds a table's read policies: the whole condition for every connection, plus one per role holding its own branch
export const workspaceReadPolicies = (name: string, wholeCondition: string, condition: WorkspaceCondition) => {
  // Roles whose branch is the same SQL share one policy; a branch that passes every row narrows nothing, so gets none
  const rolesByBranch = new Map<string, WorkspaceRole[]>();
  for (const role of WORKSPACE_ROLES) {
    const branch = condition.byRole[role];
    if (branch.trim() === 'true') continue;
    rolesByBranch.set(branch, [...(rolesByBranch.get(branch) ?? []), role]);
  }
  return [
    pgPolicy(name, { as: 'restrictive', for: 'select', using: sql.raw(wholeCondition) }),
    ...[...rolesByBranch].map(([branch, roles]) =>
      pgPolicy(`${name}_${roles.map((role) => ROLE_POLICY_SUFFIX[role]).join('_')}`, {
        as: 'restrictive',
        for: 'select',
        to: roles,
        using: sql.raw(branch),
      }),
    ),
  ];
};
