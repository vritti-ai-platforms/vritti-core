import { omit } from '@vritti/quantum-ui/lodash';
import { createStore, type StoreApi, useStore } from '@vritti/quantum-ui/store';
import type React from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import {
  type BulkAddToSiteItem,
  buildReplenishmentSchema,
  CANDIDATE_LEVELS,
  type CandidateLevel,
  type CandidateReplenishment,
  type ReplenishmentMethod,
  ReplenishmentMethodValues,
  type SiteItemCandidateRow,
} from '@/schemas/site-items';

interface CandidateReplenishmentsState {
  entered: ReadonlyMap<string, CandidateReplenishment>;
  refused: ReadonlyMap<string, string>;
  chooseMethod: (inventoryItemId: string, replenishment: ReplenishmentMethod) => void;
  enterLevel: (inventoryItemId: string, level: CandidateLevel, qty: number | null | undefined) => void;
  refuse: (reasons: ReadonlyMap<string, string>) => void;
  reset: () => void;
}

type CandidateReplenishmentsStore = StoreApi<CandidateReplenishmentsState>;

export type CandidateIssues = Partial<Record<CandidateLevel, string>>;

export type CandidateCheck = { valid: true; item: BulkAddToSiteItem } | { valid: false; issues: CandidateIssues };

const STARTING_REPLENISHMENT: CandidateReplenishment = { replenishment: ReplenishmentMethodValues.MANUAL };

// A row's replenishment as entered; a row not touched yet is on manual with no levels, as every row starts
export function replenishmentOf(
  state: Pick<CandidateReplenishmentsState, 'entered'>,
  row: SiteItemCandidateRow,
): CandidateReplenishment {
  return state.entered.get(row.id) ?? STARTING_REPLENISHMENT;
}

// The row as the bulk add sends it, or why each of its levels can't be sent as entered; checked as the forms check it
export function checkCandidate(row: SiteItemCandidateRow, entry: CandidateReplenishment): CandidateCheck {
  const result = buildReplenishmentSchema({
    safetyStock: entry.safetyStock,
    reorderPoint: entry.reorderPoint,
    allowDecimal: row.uomAllowDecimal,
  }).safeParse(entry);
  if (result.success) return { valid: true, item: { inventoryItemId: row.id, ...result.data } };
  const issues: CandidateIssues = {};
  for (const issue of result.error.issues) {
    const level = CANDIDATE_LEVELS.find((name) => name === issue.path[0]);
    if (level && issues[level] === undefined) issues[level] = issue.message;
  }
  return { valid: false, issues };
}

// Whether a selected row can't be added as it stands: the server refused it, or its levels don't pass
export function isCandidateBlocked(
  state: Pick<CandidateReplenishmentsState, 'entered' | 'refused'>,
  row: SiteItemCandidateRow,
): boolean {
  return state.refused.has(row.id) || !checkCandidate(row, replenishmentOf(state, row)).valid;
}

// Writes a row's new replenishment and lets it be sent again after a refusal
function withEntry(
  { entered, refused }: Pick<CandidateReplenishmentsState, 'entered' | 'refused'>,
  inventoryItemId: string,
  entry: CandidateReplenishment,
): Pick<CandidateReplenishmentsState, 'entered' | 'refused'> {
  const nextRefused = new Map(refused);
  nextRefused.delete(inventoryItemId);
  return { entered: new Map(entered).set(inventoryItemId, entry), refused: nextRefused };
}

// A fresh store of the Add Items page's replenishments
function createCandidateReplenishmentsStore(): CandidateReplenishmentsStore {
  return createStore<CandidateReplenishmentsState>()((set) => ({
    entered: new Map(),
    refused: new Map(),
    // A reorder point starts with no safety stock (0) until one is typed
    chooseMethod: (inventoryItemId, replenishment) =>
      set((state) =>
        withEntry(state, inventoryItemId, { safetyStock: 0, ...state.entered.get(inventoryItemId), replenishment }),
      ),
    enterLevel: (inventoryItemId, level, qty) =>
      set((state) => {
        const others = omit(state.entered.get(inventoryItemId) ?? STARTING_REPLENISHMENT, level);
        return withEntry(state, inventoryItemId, typeof qty === 'number' ? { ...others, [level]: qty } : others);
      }),
    refuse: (reasons) => set({ refused: new Map(reasons) }),
    reset: () => set({ entered: new Map(), refused: new Map() }),
  }));
}

const CandidateReplenishmentsContext = createContext<CandidateReplenishmentsStore | undefined>(undefined);

// Holds the Add Items page's typed replenishments, refused rows and purchasing group in a store of its own, outside
// React state, so a keystroke re-renders only the row's cells and whatever reads every row (the Add button)
export const CandidateReplenishmentsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store] = useState(createCandidateReplenishmentsStore);
  return <CandidateReplenishmentsContext.Provider value={store}>{children}</CandidateReplenishmentsContext.Provider>;
};

// The page's replenishments store, for reads outside render (adding the selected items); throws outside the provider
export function useCandidateReplenishmentsStore(): CandidateReplenishmentsStore {
  const store = useContext(CandidateReplenishmentsContext);
  if (!store) {
    throw new Error('useCandidateReplenishmentsStore must be used within a CandidateReplenishmentsProvider');
  }
  return store;
}

// Reads a slice of the page's replenishments, re-rendering only when that slice changes
export function useCandidateReplenishments<T>(selector: (state: CandidateReplenishmentsState) => T): T {
  return useStore(useCandidateReplenishmentsStore(), selector);
}

// One row's replenishment and its check, re-rendering its cells only when the row changes
export function useCandidateReplenishment(row: SiteItemCandidateRow): {
  entry: CandidateReplenishment;
  check: CandidateCheck;
} {
  const entry = useCandidateReplenishments((state) => replenishmentOf(state, row));
  const check = useMemo(() => checkCandidate(row, entry), [row, entry]);
  return { entry, check };
}
