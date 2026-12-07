// Makes the workspace roles commerce's policies name before its migrations run outside a deploy (drizzle-kit migrate),
// the way the deploy's migrate runner makes them. Reads PRIMARY_DB_DATABASE_DIRECT_URL (the owner connection) and
// PRIMARY_DB_USERNAME (the app login) injected by infisical.
//
//   node tools/prepare-workspace-roles.mjs
import { prepareWorkspaceRoles } from '@vritti/platform/tenancy/migrate';

await prepareWorkspaceRoles();
