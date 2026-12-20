import Decimal from '@vritti/quantum-ui/decimal';
import { createStore, type StoreApi, useStore } from '@vritti/quantum-ui/store';
import type React from 'react';
import { createContext, useContext, useState } from 'react';
import type { PackageMaterialCandidateRow } from '@/schemas/outbound-deliveries';

interface PackageMaterialQuantitiesState {
  // Quantities typed, by item; NaN where the field was emptied or holds something that is not a number
  entered: ReadonlyMap<string, number>;
  // The server's reason for each row a bulk add refused, until its quantity is typed again
  refused: ReadonlyMap<string, string>;
  enter: (inventoryItemId: string, quantity: number) => void;
  keep: (inventoryItemIds: string[]) => void;
  refuse: (reasons: ReadonlyMap<string, string>) => void;
}

type PackageMaterialQuantitiesStore = StoreApi<PackageMaterialQuantitiesState>;

export type MaterialQuantityIssue = 'needed' | 'notPositive' | 'wholeOnly' | 'tooPrecise' | 'aboveFree';

const MAX_DECIMALS = 3;

// Why a ticked material's quantity cannot be added as it stands, or null when it can
export function materialQuantityIssue(
  row: PackageMaterialCandidateRow,
  quantity: number | undefined,
): MaterialQuantityIssue | null {
  if (quantity === undefined || Number.isNaN(quantity)) return 'needed';
  if (quantity <= 0) return 'notPositive';
  if (!row.allowDecimal && !Number.isInteger(quantity)) return 'wholeOnly';
  if (new Decimal(quantity).decimalPlaces() > MAX_DECIMALS) return 'tooPrecise';
  if (quantity > row.freeStock) return 'aboveFree';
  return null;
}

// Drops the entries of a map whose key is not kept; the same map when nothing goes
function onlyKept<T>(map: ReadonlyMap<string, T>, kept: ReadonlySet<string>): ReadonlyMap<string, T> {
  const next = new Map([...map].filter(([key]) => kept.has(key)));
  return next.size === map.size ? map : next;
}

// A fresh store of the Add Material dialog's quantities
function createPackageMaterialQuantitiesStore(): PackageMaterialQuantitiesStore {
  return createStore<PackageMaterialQuantitiesState>()((set) => ({
    entered: new Map(),
    refused: new Map(),
    enter: (inventoryItemId, quantity) =>
      set(({ entered, refused }) => {
        const nextRefused = new Map(refused);
        nextRefused.delete(inventoryItemId);
        return { entered: new Map(entered).set(inventoryItemId, quantity), refused: nextRefused };
      }),
    keep: (inventoryItemIds) =>
      set(({ entered, refused }) => {
        const kept = new Set(inventoryItemIds);
        return { entered: onlyKept(entered, kept), refused: onlyKept(refused, kept) };
      }),
    refuse: (reasons) => set({ refused: new Map(reasons) }),
  }));
}

const PackageMaterialQuantitiesContext = createContext<PackageMaterialQuantitiesStore | undefined>(undefined);

// Holds the Add Material dialog's typed quantities and refused rows in a store of its own, outside React state, so a
// keystroke re-renders only the cell that reads it and whatever reads every row (the Add button)
export const PackageMaterialQuantitiesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store] = useState(createPackageMaterialQuantitiesStore);
  return (
    <PackageMaterialQuantitiesContext.Provider value={store}>{children}</PackageMaterialQuantitiesContext.Provider>
  );
};

// The dialog's quantities store, for reads outside render (adding the ticked materials); throws outside the provider
export function usePackageMaterialQuantitiesStore(): PackageMaterialQuantitiesStore {
  const store = useContext(PackageMaterialQuantitiesContext);
  if (!store) {
    throw new Error('usePackageMaterialQuantitiesStore must be used within a PackageMaterialQuantitiesProvider');
  }
  return store;
}

// Reads a slice of the dialog's quantities, re-rendering only when that slice changes
export function usePackageMaterialQuantities<T>(selector: (state: PackageMaterialQuantitiesState) => T): T {
  return useStore(usePackageMaterialQuantitiesStore(), selector);
}
