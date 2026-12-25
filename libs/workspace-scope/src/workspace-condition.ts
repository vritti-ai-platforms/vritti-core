import { sql } from '@vritti/api-sdk/drizzle-orm';
import { pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import { WORKSPACE_ROLES, type WorkspaceRole, WorkspaceRoleValues } from '@vritti/platform/tenancy';
import { LE_GUC, ORG_GUC, PURCHASING_ORG_GUC, SALES_ORG_GUC, SITE_GUC } from './settings';

export type WorkspaceCondition = { sql: string; byRole: Record<WorkspaceRole, string> };

type WorkspaceBranch = { roles: WorkspaceRole[]; when: string; condition: string; comment?: string };

// Answers for a site workspace
export const forSite = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.SITE],
  when: `${SITE_GUC} is not null`,
  condition,
  comment,
});

// Answers for a sales org workspace
export const forSalesOrg = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.SALES_ORG],
  when: `${SALES_ORG_GUC} is not null`,
  condition,
  comment,
});

// Answers for a purchasing org workspace
export const forPurchasingOrg = (condition: string, comment?: string): WorkspaceBranch => ({
  roles: [WorkspaceRoleValues.PURCHASING_ORG],
  when: `${PURCHASING_ORG_GUC} is not null`,
  condition,
  comment,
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

// Builds a condition that takes the branch of the request's workspace — as one CASE and as each role's own branch. A
// sales-org workspace also names its legal entity, so its branch always comes first — false when none is given — and
// a sales org never falls through to the legal entity's or the organization's
export const byWorkspace = (given: WorkspaceBranch[]): WorkspaceCondition => {
  const salesOrg = given.find((branch) => branch.roles.includes(WorkspaceRoleValues.SALES_ORG)) ?? forSalesOrg('false');
  const branches = [salesOrg, ...given.filter((branch) => branch !== salesOrg)];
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
  [WorkspaceRoleValues.SALES_ORG]: 'so',
  [WorkspaceRoleValues.PURCHASING_ORG]: 'po',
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
