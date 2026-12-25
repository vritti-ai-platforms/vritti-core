// Carts permission codes — MUST match the cloud catalog's authored codes exactly.
export const SO_CARTS = {
  featureCode: 'carts',
  view: 'so.carts.view',
  add: 'so.carts.add',
  edit: 'so.carts.edit',
  delete: 'so.carts.delete',
  wishlist: {
    view: 'so.carts.wishlist.view',
    add: 'so.carts.wishlist.add',
    delete: 'so.carts.wishlist.delete',
  },
  checkout: {
    view: 'so.carts.checkout.view',
    add: 'so.carts.checkout.add',
    edit: 'so.carts.checkout.edit',
    delete: 'so.carts.checkout.delete',
  },
} as const;
