import 'reflect-metadata';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { type AuthRequirement, AuthType, REQUIRE_AUTH_KEY } from '@vritti/api-sdk/auth';
import { REQUIRE_PERMISSION_KEY } from './decorators';

// Open to every signed-in user by design, as a whole class or one route of it
const OPEN_ON_PURPOSE = [
  // What a picker offers
  'CoreSelectApiController',
  'CoreSelectApiResolver',
  'SelectApiController',
  'SelectApiResolver',
  'UserController.findForSelect',
  'UserPermissionsController.getSitesSelect',
  // A person's own account
  'ActivityController',
  'AuthController.logout',
  'AuthController.mobileLogout',
  'AuthController.setPassword',
  'AuthResolver.mobileLogout',
  'ForgotPasswordController',
  'ProfileController',
  'ProfileResolver',
  'SecurityController',
  'SecurityResolver',
  // An app reading the structure of its own organization
  'LegalEntityAppResolver.appLegalEntities',
  'SalesOrganizationAppResolver.appSalesOrganizations',
  'SiteAppResolver.appSites',
];

// Routes that should name a permission and don't yet. Only ever take one off this list
const MISSING_A_PERMISSION = [
  'GoodsReceiptsResolver.goodsReceipt',
  'GoodsReceiptsResolver.goodsReceiptsFeed',
  'InventoryItemLedgerResolver.inventoryItemLedger',
  'InventoryItemLocationsResolver.createInventoryItemLocation',
  'InventoryItemLocationsResolver.deleteInventoryItemLocation',
  'InventoryItemLocationsResolver.inventoryItemLocations',
  'InventoryItemLocationsResolver.updateInventoryItemLocation',
  'InventoryItemQuantsFeedResolver.inventoryItemQuants',
  'InventoryItemStockLevelsResolver.inventoryItemStockLevels',
  'InventoryItemSuppliersResolver.inventoryItemSuppliers',
  'InventoryItemUomConversionsResolver.createInventoryItemUomConversion',
  'InventoryItemUomConversionsResolver.deleteInventoryItemUomConversion',
  'InventoryItemUomConversionsResolver.inventoryItemUomConversions',
  'InventoryItemUomConversionsResolver.updateInventoryItemUomConversion',
  'InventoryItemsResolver.createInventoryItem',
  'InventoryItemsResolver.deleteInventoryItem',
  'InventoryItemsResolver.inventoryItem',
  'InventoryItemsResolver.inventoryItems',
  'InventoryItemsResolver.updateInventoryItem',
  'MediaController.delete',
  'MediaController.getUrl',
  'MediaController.upload',
  'MediaController.uploadPublic',
];

interface Route {
  className: string;
  name: string;
  caller: AuthType;
  permission: string | undefined;
}

type RouteClass = { name: string; prototype: Record<string, unknown> };

const isRoute = (handler: object) =>
  Reflect.hasMetadata(METHOD_METADATA, handler) ||
  ['Query', 'Mutation', 'Subscription'].includes(Reflect.getMetadata('graphql:resolver_type', handler));

function routesOf(routeClass: RouteClass): Route[] {
  const handlers = Object.getOwnPropertyNames(routeClass.prototype).flatMap((name) => {
    const handler = routeClass.prototype[name];
    return typeof handler === 'function' && isRoute(handler) ? [{ name, handler }] : [];
  });
  return handlers.map(({ name, handler }) => {
    // As the guard and the interceptor read it: the route's own first, then its class's
    const read = (key: string) => Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, routeClass);
    const requirement: AuthRequirement | undefined = read(REQUIRE_AUTH_KEY);
    return {
      className: routeClass.name,
      name: `${routeClass.name}.${name}`,
      caller: requirement ? requirement.type : AuthType.Session,
      permission: read(REQUIRE_PERMISSION_KEY),
    };
  });
}

// Every HTTP route and GraphQL operation of the server, read from its decorators without starting it
function allRoutes(): Route[] {
  const source = join(__dirname, '..');
  return globSync('**/*.{controller,resolver}.ts', { cwd: source })
    .flatMap((file) => Object.values<unknown>(require(join(source, file))))
    .filter((exported): exported is RouteClass => typeof exported === 'function')
    .flatMap(routesOf);
}

describe('Every route', () => {
  const routes = allRoutes();
  // Cloud's calls are signed, and a public route has no user to hold a permission
  const withoutPermission = routes.filter(
    ({ caller, permission }) => caller !== AuthType.Cloud && caller !== AuthType.Public && !permission,
  );

  it('names the permission it needs, unless it is open on purpose', () => {
    const unexplained = withoutPermission
      .filter(({ className, name }) => !OPEN_ON_PURPOSE.includes(className) && !OPEN_ON_PURPOSE.includes(name))
      .map(({ name }) => name);

    expect(unexplained.sort()).toEqual([...MISSING_A_PERMISSION].sort());
  });

  it('is still there and still open, when it is listed as open on purpose', () => {
    const open = new Set(withoutPermission.flatMap(({ className, name }) => [className, name]));

    expect(OPEN_ON_PURPOSE.filter((name) => !open.has(name))).toEqual([]);
  });
});
