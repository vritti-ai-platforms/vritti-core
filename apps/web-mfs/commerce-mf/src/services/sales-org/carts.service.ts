import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddCartLinePayload,
  CartCounts,
  CartCreated,
  CartData,
  CartLineRef,
  CartLinesData,
  CartLinesTableResponse,
  CartsTableResponse,
  OpenCartFormData,
} from '@/schemas/carts';

const BASE = 'commerce-api/so/carts';

// Opens a customer's cart in a channel, or hands back the one they already have
export function openCart(data: OpenCartFormData): Promise<CartCreated> {
  return axios.post<CreateResponse<CartCreated>>(BASE, data).then((r) => r.data.data);
}

export function addCartLine({ cartId, ...data }: AddCartLinePayload): Promise<CartLinesData> {
  return axios.post<CartLinesData>(`${BASE}/${cartId}/items`, data).then((r) => r.data);
}

export function updateCartLine({
  cartId,
  offeringVariantId,
  quantity,
}: CartLineRef & { quantity: number }): Promise<CartLinesData> {
  return axios.patch<CartLinesData>(`${BASE}/${cartId}/items/${offeringVariantId}`, { quantity }).then((r) => r.data);
}

export function getCart(id: string): Promise<CartData> {
  return axios.get<CartData>(`${BASE}/${id}`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches the sales organization's carts from the saved table state
export function getCartsTable(): Promise<CartsTableResponse> {
  return axios.get<CartsTableResponse>(`${BASE}/table`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches one page of a cart's lines from the saved table state
export function getCartLinesTable(cartId: string): Promise<CartLinesTableResponse> {
  return axios
    .get<CartLinesTableResponse>(`${BASE}/${cartId}/items/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function getCartCounts(id: string): Promise<CartCounts> {
  return axios.get<CartCounts>(`${BASE}/${id}/counts`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches a cart's lines with its subtotal
export function getCartLines(id: string): Promise<CartLinesData> {
  return axios.get<CartLinesData>(`${BASE}/${id}/items`, { showSuccessToast: false }).then((r) => r.data);
}

export function deleteCart(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

export function removeCartLine({ cartId, offeringVariantId }: CartLineRef): Promise<CartLinesData> {
  return axios.delete<CartLinesData>(`${BASE}/${cartId}/items/${offeringVariantId}`).then((r) => r.data);
}
