// Carts permission codes — MUST match the cloud catalog's authored codes exactly.
export const SO_CARTS = {
  featureCode: 'carts',
  view: 'sales-org.carts.view',
  add: 'sales-org.carts.add',
  edit: 'sales-org.carts.edit',
  delete: 'sales-org.carts.delete',
  wishlist: {
    view: 'sales-org.carts.wishlist.view',
    add: 'sales-org.carts.wishlist.add',
    delete: 'sales-org.carts.wishlist.delete',
  },
  checkout: {
    view: 'sales-org.carts.checkout.view',
    add: 'sales-org.carts.checkout.add',
    edit: 'sales-org.carts.checkout.edit',
    delete: 'sales-org.carts.checkout.delete',
  },
} as const;
