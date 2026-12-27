import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { omit } from '@vritti/quantum-ui/lodash';
import { createStore, type StoreApi, useStore } from '@vritti/quantum-ui/store';
import type React from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import { useSiteValuationDefault } from '@/hooks/site/inventory-items';
import { type PriceControl, startingPriceIssue } from '@/schemas/item-valuation';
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
  enterPrice: (inventoryItemId: string, price: CurrencyValue) => void;
  refuse: (reasons: ReadonlyMap<string, string>) => void;
  reset: () => void;
}

type CandidateReplenishmentsStore = StoreApi<CandidateReplenishmentsState>;

export type CandidateIssues = Partial<Record<CandidateLevel | 'valuationPrice', string>>;

export type CandidateCheck = { valid: true; item: BulkAddToSiteItem } | { valid: false; issues: CandidateIssues };

const STARTING_REPLENISHMENT: CandidateReplenishment = { replenishment: ReplenishmentMethodValues.MANUAL };

// A row's replenishment as entered; a row not touched yet is on manual with no levels, as every row starts
export function replenishmentOf(
  state: Pick<CandidateReplenishmentsState, 'entered'>,
  row: SiteItemCandidateRow,
): CandidateReplenishment {
  return state.entered.get(row.id) ?? STARTING_REPLENISHMENT;
}

// The row as the bulk add sends it, or why each of its levels and its price can't be sent as entered; checked as the
// forms check it, the price against the price control the site's legal entity gives new items
export function checkCandidate(
  row: SiteItemCandidateRow,
  entry: CandidateReplenishment,
  defaultPriceControl: PriceControl | undefined,
): CandidateCheck {
  const result = buildReplenishmentSchema({
    safetyStock: entry.safetyStock,
    reorderPoint: entry.reorderPoint,
    allowDecimal: row.uomAllowDecimal,
  }).safeParse(entry);
  const priceIssue = startingPriceIssue(entry.valuationPrice, defaultPriceControl);
  if (result.success && !priceIssue) {
    return {
      valid: true,
      item: {
        inventoryItemId: row.id,
        ...result.data,
        ...(entry.valuationPrice?.value ? { valuationPrice: entry.valuationPrice } : {}),
      },
    };
  }
  const issues: CandidateIssues = {};
  if (priceIssue) issues.valuationPrice = priceIssue;
  if (!result.success) {
    for (const issue of result.error.issues) {
      const level = CANDIDATE_LEVELS.find((name) => name === issue.path[0]);
      if (level && issues[level] === undefined) issues[level] = issue.message;
    }
  }
  return { valid: false, issues };
}

// Whether a selected row can't be added as it stands: the server refused it, or its levels or price don't pass
export function isCandidateBlocked(
  state: Pick<CandidateReplenishmentsState, 'entered' | 'refused'>,
  row: SiteItemCandidateRow,
  defaultPriceControl: PriceControl | undefined,
): boolean {
  return state.refused.has(row.id) || !checkCandidate(row, replenishmentOf(state, row), defaultPriceControl).valid;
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
    enterPrice: (inventoryItemId, price) =>
      set((state) => {
        const others = omit(state.entered.get(inventoryItemId) ?? STARTING_REPLENISHMENT, 'valuationPrice');
        return withEntry(state, inventoryItemId, price.value ? { ...others, valuationPrice: price } : others);
      }),
    refuse: (reasons) => set({ refused: new Map(reasons) }),
    reset: () => set({ entered: new Map(), refused: new Map() }),
  }));
}

const CandidateReplenishmentsContext = createContext<CandidateReplenishmentsStore | undefined>(undefined);

// The price control the site's legal entity gives new items, which decides whether a row needs its price; `loading`
// until it is known
interface CandidateValuationDefault {
  defaultPriceControl: PriceControl | undefined;
  loading: boolean;
}

const CandidateValuationDefaultContext = createContext<CandidateValuationDefault | undefined>(undefined);

// Holds the Add Items page's typed replenishments, refused rows and purchasing group in a store of its own, outside
// React state, so a keystroke re-renders only the row's cells and whatever reads every row (the Add button)
export const CandidateReplenishmentsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store] = useState(createCandidateReplenishmentsStore);
  const { data, isLoading } = useSiteValuationDefault();
  const valuationDefault = useMemo(
    () => ({ defaultPriceControl: data?.defaultPriceControl, loading: isLoading }),
    [data?.defaultPriceControl, isLoading],
  );
  return (
    <CandidateReplenishmentsContext.Provider value={store}>
      <CandidateValuationDefaultContext.Provider value={valuationDefault}>
        {children}
      </CandidateValuationDefaultContext.Provider>
    </CandidateReplenishmentsContext.Provider>
  );
};

// The page's replenishments store, for reads outside render (adding the selected items); throws outside the provider
export function useCandidateReplenishmentsStore(): CandidateReplenishmentsStore {
  const store = useContext(CandidateReplenishmentsContext);
  if (!store) {
    throw new Error('useCandidateReplenishmentsStore must be used within a CandidateReplenishmentsProvider');
  }
  return store;
}

// The price control new items start with at the site, read once for the page; throws outside the provider
export function useCandidateValuationDefault(): CandidateValuationDefault {
  const valuationDefault = useContext(CandidateValuationDefaultContext);
  if (!valuationDefault) {
    throw new Error('useCandidateValuationDefault must be used within a CandidateReplenishmentsProvider');
  }
  return valuationDefault;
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
  const { defaultPriceControl } = useCandidateValuationDefault();
  const check = useMemo(() => checkCandidate(row, entry, defaultPriceControl), [row, entry, defaultPriceControl]);
  return { entry, check };
}
