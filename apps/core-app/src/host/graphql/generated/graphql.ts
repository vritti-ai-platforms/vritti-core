export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  /** A date-time string at UTC, such as 2019-12-03T09:54:33Z, compliant with the date-time format. */
  DateTime: { input: string; output: string };
  /** Arbitrary JSON value (used for Select option `additionals`). */
  JSON: { input: unknown; output: unknown };
};

export type AppLegalEntity = {
  __typename?: 'AppLegalEntity';
  code: Scalars['String']['output'];
  /** ISO 3166-1 alpha-2 */
  country: Scalars['String']['output'];
  /** ISO 4217. The currency a session in this entity prices in — the only place it is stated, so a storefront never configures one of its own. */
  currencyCode: Scalars['String']['output'];
  id: Scalars['String']['output'];
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
};

export type AppSalesChannel = {
  __typename?: 'AppSalesChannel';
  code: Scalars['String']['output'];
  /** The sites that deliver what this channel sells */
  deliveringSiteIds: Array<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type AppSalesOrganization = {
  __typename?: 'AppSalesOrganization';
  channels: Array<AppSalesChannel>;
  code: Scalars['String']['output'];
  id: Scalars['String']['output'];
  /** The legal entity that sells through it */
  legalEntityId: Scalars['String']['output'];
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
};

export type AppSite = {
  __typename?: 'AppSite';
  code: Scalars['String']['output'];
  /** The legal entity's currency, resolved so one choice carries it */
  currencyCode: Scalars['String']['output'];
  id: Scalars['String']['output'];
  /** The entity this store belongs to — picking a store picks this too */
  legalEntityId: Scalars['String']['output'];
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
  /** IANA zone, for rendering this store's own dates */
  timezone: Scalars['String']['output'];
  /** Only OUTLET sites sell to the public; a storefront switcher should offer those alone. */
  type: AppSiteType;
};

export enum AppSiteType {
  Outlet = 'OUTLET',
  Production = 'PRODUCTION',
  Warehouse = 'WAREHOUSE',
}

export type Cart = {
  __typename?: 'Cart';
  checkout: CartCheckout;
  currencyCode: Scalars['String']['output'];
  /** Each gateway the cart can be paid through, with its logo. */
  gatewayLogos: Array<CartGatewayLogo>;
  itemCount: Scalars['Int']['output'];
  selectedSiteId?: Maybe<Scalars['ID']['output']>;
  sites: Array<CartSite>;
  subtotal: Money;
  unassignedItems: Array<CartItem>;
};

export type CartCheckout = {
  __typename?: 'CartCheckout';
  /** Gateway codes that pay for every store in one payment. Empty when the stores share none. */
  gateways: Array<Scalars['String']['output']>;
};

export type CartGatewayLogo = {
  __typename?: 'CartGatewayLogo';
  /** The gateway code, e.g. razorpay. */
  gatewayCode: Scalars['String']['output'];
  /** Its logo for light backgrounds; null when none is uploaded. */
  logoUrl?: Maybe<Scalars['String']['output']>;
};

export type CartItem = {
  __typename?: 'CartItem';
  catalogListingId?: Maybe<Scalars['ID']['output']>;
  code: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isAvailable: Scalars['Boolean']['output'];
  lineTotal?: Maybe<Money>;
  name: Scalars['String']['output'];
  quantity: Scalars['Int']['output'];
  unitPrice?: Maybe<Money>;
};

export type CartQuantity = {
  __typename?: 'CartQuantity';
  code: Scalars['String']['output'];
  quantity: Scalars['Int']['output'];
};

export type CartSite = {
  __typename?: 'CartSite';
  /** Gateway codes this store accepts, e.g. razorpay. */
  gateways: Array<Scalars['String']['output']>;
  itemCount: Scalars['Int']['output'];
  items: Array<CartItem>;
  siteId: Scalars['ID']['output'];
  siteName: Scalars['String']['output'];
  subtotal: Money;
};

export type CatalogListing = {
  __typename?: 'CatalogListing';
  code: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  price: Money;
  properties: Array<ListingProperty>;
};

export type CatalogListingDetail = {
  __typename?: 'CatalogListingDetail';
  listing: CatalogListing;
  /** Only options and values an available sibling has — never one the shop cannot fulfil */
  variantOptions: Array<VariantOption>;
};

export type CatalogListings = {
  __typename?: 'CatalogListings';
  filters: Array<ListingFilter>;
  items: Array<CatalogListing>;
  page: Scalars['Int']['output'];
  perPage: Scalars['Int']['output'];
  /** Matching listings across every page */
  total: Scalars['Int']['output'];
};

export type ChangePasswordInput = {
  currentPassword: Scalars['String']['input'];
  newPassword: Scalars['String']['input'];
};

export type Checkout = {
  __typename?: 'Checkout';
  currencyCode: Scalars['String']['output'];
  /** Who the orders are for; the gateway’s page is prefilled from this. */
  customer: CheckoutCustomer;
  /** Whether every store delivers to the checkout’s address; the worst of its stores. UNKNOWN without an address, and once the checkout is no longer OPEN. */
  deliveryStatus: DeliveryStatus;
  /** ISO 8601. When the checkout closes if it is not paid; once closed (EXPIRED, CANCELLED, PAID), when it did. */
  expiresAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  orders: Array<CheckoutStoreOrder>;
  /** ISO 8601. When it was paid. */
  paidAt?: Maybe<Scalars['String']['output']>;
  /** The party’s saved address the orders are delivered to; null for takeaway. */
  partyAddressId?: Maybe<Scalars['ID']['output']>;
  /** The payment that paid it, else the latest one opened for it; null until Pay is pressed. */
  paymentIntent?: Maybe<PaymentIntent>;
  sites: Array<CheckoutStoreShare>;
  status: CheckoutStatus;
  total: Money;
};

export type CheckoutCustomer = {
  __typename?: 'CheckoutCustomer';
  email?: Maybe<Scalars['String']['output']>;
  name?: Maybe<Scalars['String']['output']>;
  /** In international form, e.g. +919876543210. */
  phone?: Maybe<Scalars['String']['output']>;
};

/** OPEN: awaiting payment. PAID: the payment landed, orders being made. CONVERTED: one order per store exists. EXPIRED: its 30-minute window closed unpaid. CANCELLED: the shopper cancelled it. */
export enum CheckoutStatus {
  Cancelled = 'CANCELLED',
  Converted = 'CONVERTED',
  Expired = 'EXPIRED',
  Open = 'OPEN',
  Paid = 'PAID',
}

export type CheckoutStoreOrder = {
  __typename?: 'CheckoutStoreOrder';
  orderId: Scalars['ID']['output'];
  orderNumber: Scalars['String']['output'];
  siteId: Scalars['ID']['output'];
};

export type CheckoutStoreShare = {
  __typename?: 'CheckoutStoreShare';
  legalEntityId: Scalars['ID']['output'];
  siteId: Scalars['ID']['output'];
  subtotal: Money;
};

export type CostCategory = {
  __typename?: 'CostCategory';
  canDelete: Scalars['Boolean']['output'];
  code: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  isSystem: Scalars['Boolean']['output'];
  kind: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type CreateCostCategoryInput = {
  code: Scalars['String']['input'];
  kind: Scalars['String']['input'];
  name: Scalars['String']['input'];
};

export type CreateInventoryItemInput = {
  categoryId: Scalars['String']['input'];
  commodityCode?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  pickStrategy?: InputMaybe<Scalars['String']['input']>;
  sku: Scalars['String']['input'];
  taxClassId: Scalars['String']['input'];
  tracking: Scalars['String']['input'];
  type: Scalars['String']['input'];
  uomId: Scalars['String']['input'];
};

export type CreateInventoryItemLocationInput = {
  isBlocked?: InputMaybe<Scalars['Boolean']['input']>;
  locationId: Scalars['ID']['input'];
};

export type CreateInventoryItemUomConversionInput = {
  primaryUomQty: Scalars['Int']['input'];
  sizeKind?: InputMaybe<Scalars['String']['input']>;
  tolerancePercent?: InputMaybe<Scalars['Float']['input']>;
  uomId: Scalars['String']['input'];
  uomQty: Scalars['Int']['input'];
};

export type CreateUomInput = {
  baseUnitId?: InputMaybe<Scalars['ID']['input']>;
  baseUomQty?: InputMaybe<Scalars['Int']['input']>;
  decimals: Scalars['Int']['input'];
  measure?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  symbol: Scalars['String']['input'];
  unCode?: InputMaybe<Scalars['String']['input']>;
  uomQty?: InputMaybe<Scalars['Int']['input']>;
};

export type DeliveryCheck = {
  __typename?: 'DeliveryCheck';
  /** Whether a courier of the store takes cash on delivery there. */
  codAvailable: Scalars['Boolean']['output'];
  postalCode: Scalars['String']['output'];
  siteId: Scalars['ID']['output'];
  status: DeliveryStatus;
};

/** DELIVERABLE: a courier of the store delivers there. NOT_DELIVERABLE: none does. UNKNOWN: the couriers could not be asked; never blocks a shopper. */
export enum DeliveryStatus {
  Deliverable = 'DELIVERABLE',
  NotDeliverable = 'NOT_DELIVERABLE',
  Unknown = 'UNKNOWN',
}

export type FeedFilterInput = {
  field: Scalars['String']['input'];
  operator: Scalars['String']['input'];
  value: Array<Scalars['String']['input']>;
};

export type FeedSearchInput = {
  columnId: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type FeedSortInput = {
  direction: Scalars['String']['input'];
  field: Scalars['String']['input'];
};

export type GoodsReceipt = {
  __typename?: 'GoodsReceipt';
  carrier?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['String']['output'];
  deliveryNumber: Scalars['String']['output'];
  deliverySource: Scalars['String']['output'];
  expectedDeliveryDate?: Maybe<Scalars['String']['output']>;
  grNumber: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  inboundDeliveryId: Scalars['ID']['output'];
  isPostable: Scalars['Boolean']['output'];
  itemCount: Scalars['Int']['output'];
  legalEntityId: Scalars['ID']['output'];
  notes?: Maybe<Scalars['String']['output']>;
  poNumbers: Array<Scalars['String']['output']>;
  postedAt?: Maybe<Scalars['String']['output']>;
  receivedDate: Scalars['String']['output'];
  siteId: Scalars['ID']['output'];
  status: Scalars['String']['output'];
  supplierDeliveryNoteDate?: Maybe<Scalars['String']['output']>;
  supplierDeliveryNoteNumber?: Maybe<Scalars['String']['output']>;
  supplierId: Scalars['String']['output'];
  supplierName: Scalars['String']['output'];
  trackingNumber?: Maybe<Scalars['String']['output']>;
};

export type GoodsReceiptConnection = {
  __typename?: 'GoodsReceiptConnection';
  edges: Array<GoodsReceiptEdge>;
  pageInfo: GoodsReceiptPageInfo;
};

export type GoodsReceiptEdge = {
  __typename?: 'GoodsReceiptEdge';
  cursor: Scalars['String']['output'];
  node: GoodsReceipt;
};

export type GoodsReceiptPageInfo = {
  __typename?: 'GoodsReceiptPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItem = {
  __typename?: 'InventoryItem';
  canDelete: Scalars['Boolean']['output'];
  categoryId: Scalars['String']['output'];
  categoryName: Scalars['String']['output'];
  commodityCode?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['String']['output'];
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  pickStrategy: Scalars['String']['output'];
  sku: Scalars['String']['output'];
  taxClassId: Scalars['String']['output'];
  taxClassName: Scalars['String']['output'];
  tracking: Scalars['String']['output'];
  type: Scalars['String']['output'];
  uomId: Scalars['String']['output'];
  uomSymbol: Scalars['String']['output'];
  updatedAt: Scalars['String']['output'];
};

export type InventoryItemConnection = {
  __typename?: 'InventoryItemConnection';
  edges: Array<InventoryItemEdge>;
  pageInfo: InventoryItemPageInfo;
};

export type InventoryItemEdge = {
  __typename?: 'InventoryItemEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItem;
};

export type InventoryItemLedgerConnection = {
  __typename?: 'InventoryItemLedgerConnection';
  edges: Array<InventoryItemLedgerEdge>;
  pageInfo: InventoryItemLedgerPageInfo;
};

export type InventoryItemLedgerEdge = {
  __typename?: 'InventoryItemLedgerEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItemLedgerEntry;
};

export type InventoryItemLedgerEntry = {
  __typename?: 'InventoryItemLedgerEntry';
  balanceAfter?: Maybe<Scalars['Float']['output']>;
  createdAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  notes?: Maybe<Scalars['String']['output']>;
  packQty?: Maybe<Scalars['Int']['output']>;
  packUomSymbol?: Maybe<Scalars['String']['output']>;
  quantity: Scalars['Float']['output'];
  referenceId?: Maybe<Scalars['ID']['output']>;
  referenceType?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
};

export type InventoryItemLedgerPageInfo = {
  __typename?: 'InventoryItemLedgerPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemLocation = {
  __typename?: 'InventoryItemLocation';
  id: Scalars['ID']['output'];
  inventoryItemId: Scalars['ID']['output'];
  isBlocked: Scalars['Boolean']['output'];
  locationId: Scalars['ID']['output'];
  locationName?: Maybe<Scalars['String']['output']>;
  locationPath?: Maybe<Scalars['String']['output']>;
};

export type InventoryItemLocationConnection = {
  __typename?: 'InventoryItemLocationConnection';
  edges: Array<InventoryItemLocationEdge>;
  pageInfo: InventoryItemLocationPageInfo;
};

export type InventoryItemLocationEdge = {
  __typename?: 'InventoryItemLocationEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItemLocation;
};

export type InventoryItemLocationPageInfo = {
  __typename?: 'InventoryItemLocationPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemPageInfo = {
  __typename?: 'InventoryItemPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemQuant = {
  __typename?: 'InventoryItemQuant';
  availablePackQty?: Maybe<Scalars['Int']['output']>;
  availableQuantity: Scalars['Float']['output'];
  createdAt: Scalars['String']['output'];
  expiryDate?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  locationId: Scalars['ID']['output'];
  locationName?: Maybe<Scalars['String']['output']>;
  locationPath?: Maybe<Scalars['String']['output']>;
  lotId?: Maybe<Scalars['ID']['output']>;
  lotNumber?: Maybe<Scalars['String']['output']>;
  manufacturingDate?: Maybe<Scalars['String']['output']>;
  packQty?: Maybe<Scalars['Int']['output']>;
  packUomSymbol?: Maybe<Scalars['String']['output']>;
  quantity: Scalars['Float']['output'];
  reservedQuantity: Scalars['Float']['output'];
};

export type InventoryItemQuantConnection = {
  __typename?: 'InventoryItemQuantConnection';
  edges: Array<InventoryItemQuantEdge>;
  pageInfo: InventoryItemQuantPageInfo;
};

export type InventoryItemQuantEdge = {
  __typename?: 'InventoryItemQuantEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItemQuant;
};

export type InventoryItemQuantPageInfo = {
  __typename?: 'InventoryItemQuantPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemStockLevel = {
  __typename?: 'InventoryItemStockLevel';
  availableQuantity: Scalars['Float']['output'];
  id: Scalars['ID']['output'];
  locationId: Scalars['ID']['output'];
  locationName?: Maybe<Scalars['String']['output']>;
  locationPath?: Maybe<Scalars['String']['output']>;
  reservedQuantity: Scalars['Float']['output'];
  stockedQuantity: Scalars['Float']['output'];
};

export type InventoryItemStockLevelConnection = {
  __typename?: 'InventoryItemStockLevelConnection';
  edges: Array<InventoryItemStockLevelEdge>;
  pageInfo: InventoryItemStockLevelPageInfo;
};

export type InventoryItemStockLevelEdge = {
  __typename?: 'InventoryItemStockLevelEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItemStockLevel;
};

export type InventoryItemStockLevelPageInfo = {
  __typename?: 'InventoryItemStockLevelPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemSupplier = {
  __typename?: 'InventoryItemSupplier';
  id: Scalars['ID']['output'];
  isPreferred: Scalars['Boolean']['output'];
  leadTimeDays?: Maybe<Scalars['Int']['output']>;
  minOrderQuantity?: Maybe<Scalars['Float']['output']>;
  supplierCode?: Maybe<Scalars['String']['output']>;
  supplierId: Scalars['ID']['output'];
  supplierItemCode?: Maybe<Scalars['String']['output']>;
  supplierName?: Maybe<Scalars['String']['output']>;
  unitPrice?: Maybe<SupplierUnitPrice>;
  uomId: Scalars['ID']['output'];
  uomSymbol: Scalars['String']['output'];
};

export type InventoryItemSupplierConnection = {
  __typename?: 'InventoryItemSupplierConnection';
  edges: Array<InventoryItemSupplierEdge>;
  pageInfo: InventoryItemSupplierPageInfo;
};

export type InventoryItemSupplierEdge = {
  __typename?: 'InventoryItemSupplierEdge';
  cursor: Scalars['String']['output'];
  node: InventoryItemSupplier;
};

export type InventoryItemSupplierPageInfo = {
  __typename?: 'InventoryItemSupplierPageInfo';
  endCursor?: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
};

export type InventoryItemUomConversion = {
  __typename?: 'InventoryItemUomConversion';
  canDelete: Scalars['Boolean']['output'];
  canEdit: Scalars['Boolean']['output'];
  createdAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  inventoryItemId: Scalars['ID']['output'];
  primaryUomQty: Scalars['Int']['output'];
  sizeKind: Scalars['String']['output'];
  toPrimaryConversionFactor: Scalars['Float']['output'];
  toUomConversionFactor: Scalars['Float']['output'];
  tolerancePercent?: Maybe<Scalars['Float']['output']>;
  uomId: Scalars['ID']['output'];
  uomName: Scalars['String']['output'];
  uomQty: Scalars['Int']['output'];
  uomSymbol: Scalars['String']['output'];
  updatedAt: Scalars['String']['output'];
};

/** One property the listings can be filtered by, with the control its type calls for */
export type ListingFilter = {
  __typename?: 'ListingFilter';
  code: Scalars['String']['output'];
  /** Whether products come in several values of it; these filters come first */
  isVariant: Scalars['Boolean']['output'];
  /** NUMBER or DATE: the largest or latest value on sale */
  max?: Maybe<Scalars['String']['output']>;
  /** NUMBER or DATE: the smallest or earliest value on sale */
  min?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
  /** VALUE_LIST: pick values. NUMBER: a range or values. BOOLEAN: yes or no. DATE: a date range. */
  type: PropertyType;
  /** NUMBER in a unit group: the unit min, max and a range sent back are in */
  unit?: Maybe<PropertyUnit>;
  values: Array<ListingFilterValue>;
};

export type ListingFilterValue = {
  __typename?: 'ListingFilterValue';
  /** Listings showing this value. Zero renders disabled rather than hidden. */
  count: Scalars['Int']['output'];
  /** What FilterInput.values names this value by */
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
};

/** One property a listing shows, with the value or values it has */
export type ListingProperty = {
  __typename?: 'ListingProperty';
  code: Scalars['String']['output'];
  /** Whether the product comes in several values of it, one per variant */
  isVariant: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
  type: PropertyType;
  values: Array<PropertyValue>;
};

export type LookupOrganization = {
  __typename?: 'LookupOrganization';
  id: Scalars['ID']['output'];
  logoDarkUrl?: Maybe<Scalars['String']['output']>;
  logoLightUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  subdomain: Scalars['String']['output'];
};

export type MessageResponse = {
  __typename?: 'MessageResponse';
  message: Scalars['String']['output'];
  success?: Maybe<Scalars['Boolean']['output']>;
};

export type MobileAuthSession = {
  __typename?: 'MobileAuthSession';
  accessToken?: Maybe<Scalars['String']['output']>;
  expiresIn?: Maybe<Scalars['Int']['output']>;
  isAuthenticated?: Maybe<Scalars['Boolean']['output']>;
  refreshToken?: Maybe<Scalars['String']['output']>;
};

export type MobileLoginInput = {
  email: Scalars['String']['input'];
  organizationId: Scalars['ID']['input'];
  password: Scalars['String']['input'];
};

export type MobileRefreshInput = {
  refreshToken: Scalars['String']['input'];
};

export type MobileTokens = {
  __typename?: 'MobileTokens';
  accessToken: Scalars['String']['output'];
  expiresIn: Scalars['Int']['output'];
  refreshToken: Scalars['String']['output'];
};

export type Money = {
  __typename?: 'Money';
  currency: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  changePassword: MessageResponse;
  createCostCategory: CostCategory;
  createInventoryItem: InventoryItem;
  createInventoryItemLocation: InventoryItemLocation;
  createInventoryItemUomConversion: InventoryItemUomConversion;
  createUom: Uom;
  createUomMeasure: UomMeasure;
  deleteCostCategory: MutationResult;
  deleteInventoryItem: MutationResult;
  deleteInventoryItemLocation: MutationResult;
  deleteInventoryItemUomConversion: MutationResult;
  deleteUom: MutationResult;
  deleteUomMeasure: MutationResult;
  mobileLogin: MobileAuthSession;
  mobileLogout: MessageResponse;
  mobileRefreshTokens: MobileTokens;
  revokeAllSessions: MessageResponse;
  revokeSession: MessageResponse;
  turnOffUom: MutationResult;
  turnOnUom: MutationResult;
  updateCostCategory: CostCategory;
  updateInventoryItem: InventoryItem;
  updateInventoryItemLocation: MutationResult;
  updateInventoryItemUomConversion: MutationResult;
  updateUom: Uom;
  updateUomMeasure: MutationResult;
};

export type MutationChangePasswordArgs = {
  input: ChangePasswordInput;
};

export type MutationCreateCostCategoryArgs = {
  input: CreateCostCategoryInput;
};

export type MutationCreateInventoryItemArgs = {
  input: CreateInventoryItemInput;
};

export type MutationCreateInventoryItemLocationArgs = {
  input: CreateInventoryItemLocationInput;
  inventoryItemId: Scalars['ID']['input'];
};

export type MutationCreateInventoryItemUomConversionArgs = {
  input: CreateInventoryItemUomConversionInput;
  inventoryItemId: Scalars['ID']['input'];
};

export type MutationCreateUomArgs = {
  input: CreateUomInput;
};

export type MutationCreateUomMeasureArgs = {
  input: UomMeasureInput;
};

export type MutationDeleteCostCategoryArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteInventoryItemArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteInventoryItemLocationArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteInventoryItemUomConversionArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteUomArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteUomMeasureArgs = {
  id: Scalars['ID']['input'];
};

export type MutationMobileLoginArgs = {
  input: MobileLoginInput;
};

export type MutationMobileRefreshTokensArgs = {
  input: MobileRefreshInput;
};

export type MutationRevokeSessionArgs = {
  sessionId: Scalars['ID']['input'];
};

export type MutationTurnOffUomArgs = {
  unCode: Scalars['String']['input'];
};

export type MutationTurnOnUomArgs = {
  unCode: Scalars['String']['input'];
};

export type MutationUpdateCostCategoryArgs = {
  id: Scalars['ID']['input'];
  input: UpdateCostCategoryInput;
};

export type MutationUpdateInventoryItemArgs = {
  id: Scalars['ID']['input'];
  input: UpdateInventoryItemInput;
};

export type MutationUpdateInventoryItemLocationArgs = {
  id: Scalars['ID']['input'];
  input: UpdateInventoryItemLocationInput;
};

export type MutationUpdateInventoryItemUomConversionArgs = {
  id: Scalars['ID']['input'];
  input: UpdateInventoryItemUomConversionInput;
};

export type MutationUpdateUomArgs = {
  id: Scalars['ID']['input'];
  input: UpdateUomInput;
};

export type MutationUpdateUomMeasureArgs = {
  id: Scalars['ID']['input'];
  input: UomMeasureInput;
};

export type MutationResult = {
  __typename?: 'MutationResult';
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type OfferingVariantOption = {
  __typename?: 'OfferingVariantOption';
  code: Scalars['String']['output'];
  id: Scalars['ID']['output'];
};

export type OfferingVariantOptions = {
  __typename?: 'OfferingVariantOptions';
  items: Array<OfferingVariantOption>;
  /** Matching variants across every page, after excludeIds */
  total: Scalars['Int']['output'];
};

export type PartyAddress = {
  __typename?: 'PartyAddress';
  city?: Maybe<Scalars['String']['output']>;
  countryCode: Scalars['String']['output'];
  dependentLocality?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  isDefault: Scalars['Boolean']['output'];
  line1: Scalars['String']['output'];
  line2?: Maybe<Scalars['String']['output']>;
  postalCode?: Maybe<Scalars['String']['output']>;
  /** The region as the country's list stores it */
  region?: Maybe<Scalars['String']['output']>;
};

export type PaymentCheckout = {
  __typename?: 'PaymentCheckout';
  /** Path on the core API the gateway's checkout posts its result to. Prefix it with the core origin. */
  callbackPath?: Maybe<Scalars['String']['output']>;
  /** Path on the core API the gateway's checkout sends a cancelled payment to. Prefix it with the core origin. */
  cancelPath?: Maybe<Scalars['String']['output']>;
  gateway: Scalars['String']['output'];
  payload: Scalars['String']['output'];
};

export type PaymentFailure = {
  __typename?: 'PaymentFailure';
  code?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
};

export type PaymentIntent = {
  __typename?: 'PaymentIntent';
  amount: Money;
  checkout?: Maybe<PaymentCheckout>;
  /** The checkout this payment is for, when it pays one. */
  checkoutId?: Maybe<Scalars['ID']['output']>;
  createdAt: Scalars['String']['output'];
  description?: Maybe<Scalars['String']['output']>;
  expiresAt?: Maybe<Scalars['String']['output']>;
  failure?: Maybe<PaymentFailure>;
  /** The gateway the payment goes through, e.g. razorpay. */
  gatewayCode: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /** The payment method: the one the shopper chose before paying, then the one they actually paid with. */
  method?: Maybe<Scalars['String']['output']>;
  paidAt?: Maybe<Scalars['String']['output']>;
  reference: PaymentReference;
  status: PaymentIntentStatus;
};

export enum PaymentIntentStatus {
  Canceled = 'CANCELED',
  Created = 'CREATED',
  Expired = 'EXPIRED',
  Failed = 'FAILED',
  Processing = 'PROCESSING',
  Refunded = 'REFUNDED',
  RefundFailed = 'REFUND_FAILED',
  RefundPending = 'REFUND_PENDING',
  RequiresAction = 'REQUIRES_ACTION',
  Succeeded = 'SUCCEEDED',
}

export type PaymentReference = {
  __typename?: 'PaymentReference';
  id: Scalars['String']['output'];
  type: Scalars['String']['output'];
};

export type Person = {
  __typename?: 'Person';
  displayName: Scalars['String']['output'];
  email?: Maybe<Scalars['String']['output']>;
  firstName?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  lastName?: Maybe<Scalars['String']['output']>;
  phone?: Maybe<Scalars['String']['output']>;
};

export type PersonCommunication = {
  __typename?: 'PersonCommunication';
  channel: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  isPrimary: Scalars['Boolean']['output'];
  value: Scalars['String']['output'];
};

export type Profile = {
  __typename?: 'Profile';
  createdAt: Scalars['String']['output'];
  displayName: Scalars['String']['output'];
  email: Scalars['String']['output'];
  fullName: Scalars['String']['output'];
  hasPassword: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  lastLoginAt?: Maybe<Scalars['String']['output']>;
  locale: Scalars['String']['output'];
  profilePictureUrl?: Maybe<Scalars['String']['output']>;
  status: Scalars['String']['output'];
  timezone: Scalars['String']['output'];
};

export enum PropertyType {
  Boolean = 'BOOLEAN',
  Date = 'DATE',
  Number = 'NUMBER',
  Text = 'TEXT',
  ValueList = 'VALUE_LIST',
}

export type PropertyUnit = {
  __typename?: 'PropertyUnit';
  name: Scalars['String']['output'];
  symbol: Scalars['String']['output'];
};

/** One value of a property. The typed fields are set for the property type they belong to. */
export type PropertyValue = {
  __typename?: 'PropertyValue';
  /** NUMBER: its size in the base unit of its unit group */
  baseNumber?: Maybe<Scalars['String']['output']>;
  /** BOOLEAN: yes or no */
  boolean?: Maybe<Scalars['Boolean']['output']>;
  /** DATE: the date, YYYY-MM-DD */
  date?: Maybe<Scalars['String']['output']>;
  /** What a filter names the value by: a list entry's code, a number's size in the base unit of its unit group, true or false, or the date */
  key: Scalars['String']['output'];
  /** The value as shown, e.g. 250 g */
  label: Scalars['String']['output'];
  /** NUMBER: the figure as entered, a decimal string */
  number?: Maybe<Scalars['String']['output']>;
  /** NUMBER in a unit group: the unit it was entered in */
  unit?: Maybe<PropertyUnit>;
};

export type Query = {
  __typename?: 'Query';
  categoriesOptions: SelectOptions;
  costCategories: Array<CostCategory>;
  costCategoriesOptions: SelectOptions;
  goodsReceipt: GoodsReceipt;
  goodsReceiptsFeed: GoodsReceiptConnection;
  inventoryItem: InventoryItem;
  inventoryItemLedger: InventoryItemLedgerConnection;
  inventoryItemLocations: InventoryItemLocationConnection;
  inventoryItemLotsOptions: SelectOptions;
  inventoryItemQuants: InventoryItemQuantConnection;
  inventoryItemQuantsOptions: SelectOptions;
  inventoryItemSerialsOptions: SelectOptions;
  inventoryItemStockLevels: InventoryItemStockLevelConnection;
  inventoryItemSuppliers: InventoryItemSupplierConnection;
  inventoryItemUomConversions: Array<InventoryItemUomConversion>;
  inventoryItems: InventoryItemConnection;
  inventoryItemsOptions: SelectOptions;
  locationsOptions: SelectOptions;
  organizationsByEmail: Array<LookupOrganization>;
  paymentTermsOptions: SelectOptions;
  profile: Profile;
  purchaseOrderItemsOptions: SelectOptions;
  purchaseOrdersOptions: SelectOptions;
  purchasesOptions: SelectOptions;
  sessions: Array<UserSession>;
  supplierItemsOptions: SelectOptions;
  suppliersOptions: SelectOptions;
  taxClassesOptions: SelectOptions;
  taxGroupsOptions: SelectOptions;
  uom: Uom;
  uomMeasures: Array<UomMeasure>;
  uomOptions: SelectOptions;
  uoms: Array<Uom>;
  usersOptions: SelectOptions;
};

export type QueryCategoriesOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryCostCategoriesArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type QueryCostCategoriesOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryGoodsReceiptArgs = {
  id: Scalars['ID']['input'];
};

export type QueryGoodsReceiptsFeedArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<FeedSearchInput>;
};

export type QueryInventoryItemArgs = {
  id: Scalars['ID']['input'];
};

export type QueryInventoryItemLedgerArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  inventoryItemId: Scalars['ID']['input'];
};

export type QueryInventoryItemLocationsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  inventoryItemId: Scalars['ID']['input'];
};

export type QueryInventoryItemLotsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  inventoryItemId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryInventoryItemQuantsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  inventoryItemId: Scalars['ID']['input'];
};

export type QueryInventoryItemQuantsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  inventoryItemId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryInventoryItemSerialsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  quantId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryInventoryItemStockLevelsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  inventoryItemId: Scalars['ID']['input'];
};

export type QueryInventoryItemSuppliersArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  inventoryItemId: Scalars['ID']['input'];
  purchasingOrganizationId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryInventoryItemUomConversionsArgs = {
  inventoryItemId: Scalars['ID']['input'];
};

export type QueryInventoryItemsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  filters?: InputMaybe<Array<FeedFilterInput>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<FeedSearchInput>;
  sort?: InputMaybe<Array<FeedSortInput>>;
};

export type QueryInventoryItemsOptionsArgs = {
  excludeOnSupplierId?: InputMaybe<Scalars['ID']['input']>;
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryLocationsOptionsArgs = {
  excludeUsedOnGoodsReceiptItemId?: InputMaybe<Scalars['ID']['input']>;
  goodsReceiptLotId?: InputMaybe<Scalars['ID']['input']>;
  input?: InputMaybe<SelectOptionsInput>;
  inventoryItemId?: InputMaybe<Scalars['ID']['input']>;
  locationRoles?: InputMaybe<Scalars['String']['input']>;
};

export type QueryOrganizationsByEmailArgs = {
  email: Scalars['String']['input'];
};

export type QueryPaymentTermsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryPurchaseOrderItemsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  purchaseOrderId: Scalars['String']['input'];
};

export type QueryPurchaseOrdersOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  status?: InputMaybe<Scalars['String']['input']>;
  supplierId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryPurchasesOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QuerySupplierItemsOptionsArgs = {
  excludeOnGoodsReceiptId?: InputMaybe<Scalars['String']['input']>;
  input?: InputMaybe<SelectOptionsInput>;
  purchaseOrderId?: InputMaybe<Scalars['String']['input']>;
  supplierId?: InputMaybe<Scalars['String']['input']>;
};

export type QuerySuppliersOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryTaxClassesOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryTaxGroupsOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type QueryUomArgs = {
  id: Scalars['ID']['input'];
};

export type QueryUomOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
  kind?: InputMaybe<Scalars['String']['input']>;
  measureId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryUomsArgs = {
  measure?: InputMaybe<Scalars['String']['input']>;
};

export type QueryUsersOptionsArgs = {
  input?: InputMaybe<SelectOptionsInput>;
};

export type SelectGroup = {
  __typename?: 'SelectGroup';
  id: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type SelectOption = {
  __typename?: 'SelectOption';
  additionals?: Maybe<Scalars['JSON']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  groupId?: Maybe<Scalars['String']['output']>;
  label: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type SelectOptions = {
  __typename?: 'SelectOptions';
  groups?: Maybe<Array<SelectGroup>>;
  hasMore: Scalars['Boolean']['output'];
  options: Array<SelectOption>;
  totalCount?: Maybe<Scalars['Int']['output']>;
};

export type SelectOptionsInput = {
  additionalKeys?: InputMaybe<Scalars['String']['input']>;
  descriptionKey?: InputMaybe<Scalars['String']['input']>;
  excludeIds?: InputMaybe<Scalars['String']['input']>;
  groupIdKey?: InputMaybe<Scalars['String']['input']>;
  labelKey?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderByKey?: InputMaybe<Scalars['String']['input']>;
  orderDirection?: InputMaybe<Scalars['String']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  valueKey?: InputMaybe<Scalars['String']['input']>;
  values?: InputMaybe<Scalars['String']['input']>;
  withTotalCount?: InputMaybe<Scalars['Boolean']['input']>;
};

export type SendSmsOtpResult = {
  __typename?: 'SendSmsOtpResult';
  codeLength: Scalars['Int']['output'];
  expiresAt: Scalars['DateTime']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
  sent: Scalars['Boolean']['output'];
};

export type SendWhatsappOtpResult = {
  __typename?: 'SendWhatsappOtpResult';
  codeLength: Scalars['Int']['output'];
  expiresAt: Scalars['DateTime']['output'];
  resendAvailableAt: Scalars['DateTime']['output'];
  sent: Scalars['Boolean']['output'];
};

export type SupplierUnitPrice = {
  __typename?: 'SupplierUnitPrice';
  currency: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type Uom = {
  __typename?: 'Uom';
  baseOffset?: Maybe<Scalars['Float']['output']>;
  baseSymbol?: Maybe<Scalars['String']['output']>;
  baseUnitId?: Maybe<Scalars['ID']['output']>;
  baseUomQty: Scalars['Float']['output'];
  decimals: Scalars['Int']['output'];
  id?: Maybe<Scalars['ID']['output']>;
  isMain: Scalars['Boolean']['output'];
  isOn: Scalars['Boolean']['output'];
  isStandard: Scalars['Boolean']['output'];
  isUsed: Scalars['Boolean']['output'];
  measureId?: Maybe<Scalars['ID']['output']>;
  name: Scalars['String']['output'];
  ownTwin?: Maybe<UomOwnTwin>;
  symbol: Scalars['String']['output'];
  unCode?: Maybe<Scalars['String']['output']>;
  uomQty: Scalars['Float']['output'];
};

export type UomMeasure = {
  __typename?: 'UomMeasure';
  canDelete: Scalars['Boolean']['output'];
  id?: Maybe<Scalars['ID']['output']>;
  key: Scalars['ID']['output'];
  mainUnitSymbol?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  standardCode?: Maybe<Scalars['String']['output']>;
  unitsOn: Scalars['Int']['output'];
};

export type UomMeasureInput = {
  name: Scalars['String']['input'];
};

export type UomOwnTwin = {
  __typename?: 'UomOwnTwin';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  sameSize: Scalars['Boolean']['output'];
  symbol: Scalars['String']['output'];
};

export type UpdateCostCategoryInput = {
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateInventoryItemInput = {
  categoryId?: InputMaybe<Scalars['String']['input']>;
  commodityCode?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  pickStrategy?: InputMaybe<Scalars['String']['input']>;
  sku?: InputMaybe<Scalars['String']['input']>;
  taxClassId?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<Scalars['String']['input']>;
  uomId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateInventoryItemLocationInput = {
  isBlocked: Scalars['Boolean']['input'];
};

export type UpdateInventoryItemUomConversionInput = {
  primaryUomQty: Scalars['Int']['input'];
  sizeKind?: InputMaybe<Scalars['String']['input']>;
  tolerancePercent?: InputMaybe<Scalars['Float']['input']>;
  uomQty: Scalars['Int']['input'];
};

export type UpdateUomInput = {
  baseUomQty?: InputMaybe<Scalars['Int']['input']>;
  decimals?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  symbol?: InputMaybe<Scalars['String']['input']>;
  unCode?: InputMaybe<Scalars['String']['input']>;
  uomQty?: InputMaybe<Scalars['Int']['input']>;
};

export type UserSession = {
  __typename?: 'UserSession';
  device: Scalars['String']['output'];
  ipAddress?: Maybe<Scalars['String']['output']>;
  isCurrent: Scalars['Boolean']['output'];
  lastActive: Scalars['String']['output'];
  sessionId: Scalars['ID']['output'];
};

/** One property a product comes in several values of, e.g. Pack Size */
export type VariantOption = {
  __typename?: 'VariantOption';
  /** The property code, e.g. pack-size */
  code: Scalars['String']['output'];
  name: Scalars['String']['output'];
  sortOrder: Scalars['Int']['output'];
  type: PropertyType;
  values: Array<VariantOptionValue>;
};

export type VariantOptionValue = {
  __typename?: 'VariantOptionValue';
  selected: Scalars['Boolean']['output'];
  value: PropertyValue;
  /** The sibling that has this value while holding every other option where it is. Null when that combination is not sold here — render it disabled rather than hiding it, or the range looks smaller than it is. */
  variantCode?: Maybe<Scalars['String']['output']>;
};

export type VerifySmsOtpResult = {
  __typename?: 'VerifySmsOtpResult';
  verified: Scalars['Boolean']['output'];
};

export type VerifyWhatsappOtpResult = {
  __typename?: 'VerifyWhatsappOtpResult';
  verified: Scalars['Boolean']['output'];
};

export type WishlistAddResult = {
  __typename?: 'WishlistAddResult';
  alreadyExists: Scalars['Boolean']['output'];
  wishlist: Array<WishlistItem>;
};

export type WishlistItem = {
  __typename?: 'WishlistItem';
  catalogListingId?: Maybe<Scalars['ID']['output']>;
  code: Scalars['String']['output'];
  createdAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isAvailable: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  price?: Maybe<Money>;
};
