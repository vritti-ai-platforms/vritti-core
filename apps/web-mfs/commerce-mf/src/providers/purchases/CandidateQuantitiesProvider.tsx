import { createStore, type StoreApi, useStore } from '@vritti/quantum-ui/store';
import { decimalsMessage, fitsDecimals } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { createContext, useContext, useState } from 'react';
import type { PurchaseItemCandidateRow } from '@/schemas/purchases';

interface CandidateQuantitiesState {
  // Quantities the buyer typed, in each item's primary unit; null where they cleared one
  entered: ReadonlyMap<string, number | null>;
  // The server's reason for each row a bulk add refused, until its quantity is typed again
  refused: ReadonlyMap<string, string>;
  enter: (inventoryItemId: string, primaryQty: number | null) => void;
  refuse: (reasons: ReadonlyMap<string, string>) => void;
  reset: () => void;
}

type CandidateQuantitiesStore = StoreApi<CandidateQuantitiesState>;

// Why a picked item's quantity cannot be added as it stands, or null when it can
export function quantityIssue(row: PurchaseItemCandidateRow, primaryQty: number | null): string | null {
  if (primaryQty === null) return 'Quantity needed';
  if (primaryQty <= 0) return 'Enter a quantity above 0';
  if (!fitsDecimals(primaryQty, row.uomDecimals)) return decimalsMessage(row.uomDecimals);
  return null;
}

// A row's quantity: the one entered (null where cleared), else its suggested quantity
export function quantityOf(
  state: Pick<CandidateQuantitiesState, 'entered'>,
  row: PurchaseItemCandidateRow,
): number | null {
  return state.entered.has(row.id) ? (state.entered.get(row.id) ?? null) : row.fillPrimaryQty;
}

// Why a row can't be added: the server's reason after a refused add, else the page's own check
function issueOf(state: CandidateQuantitiesState, row: PurchaseItemCandidateRow): string | null {
  return state.refused.get(row.id) ?? quantityIssue(row, quantityOf(state, row));
}

// A fresh store of the Add Items page's quantities
function createCandidateQuantitiesStore(): CandidateQuantitiesStore {
  return createStore<CandidateQuantitiesState>()((set) => ({
    entered: new Map(),
    refused: new Map(),
    enter: (inventoryItemId, primaryQty) =>
      set(({ entered, refused }) => {
        const nextRefused = new Map(refused);
        nextRefused.delete(inventoryItemId);
        return { entered: new Map(entered).set(inventoryItemId, primaryQty), refused: nextRefused };
      }),
    refuse: (reasons) => set({ refused: new Map(reasons) }),
    reset: () => set({ entered: new Map(), refused: new Map() }),
  }));
}

const CandidateQuantitiesContext = createContext<CandidateQuantitiesStore | undefined>(undefined);

// Holds the Add Items page's typed quantities and refused rows in a store of its own, outside React state, so a
// keystroke re-renders only the cell that reads it and whatever reads every row (the Add button)
export const CandidateQuantitiesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store] = useState(createCandidateQuantitiesStore);
  return <CandidateQuantitiesContext.Provider value={store}>{children}</CandidateQuantitiesContext.Provider>;
};

// The page's quantities store, for reads outside render (adding the selected items); throws outside the provider
export function useCandidateQuantitiesStore(): CandidateQuantitiesStore {
  const store = useContext(CandidateQuantitiesContext);
  if (!store) throw new Error('useCandidateQuantitiesStore must be used within a CandidateQuantitiesProvider');
  return store;
}

// Reads a slice of the page's quantities, re-rendering only when that slice changes
export function useCandidateQuantities<T>(selector: (state: CandidateQuantitiesState) => T): T {
  return useStore(useCandidateQuantitiesStore(), selector);
}

// One row's quantity and issue, re-rendering its cell only when either of them changes
export function useCandidateQuantity(row: PurchaseItemCandidateRow): { quantity: number | null; issue: string | null } {
  const quantity = useCandidateQuantities((state) => quantityOf(state, row));
  const issue = useCandidateQuantities((state) => issueOf(state, row));
  return { quantity, issue };
}
