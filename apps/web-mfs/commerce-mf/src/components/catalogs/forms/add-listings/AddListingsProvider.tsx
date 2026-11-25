import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type React from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { CatalogsBinding } from '@/components/catalogs/bindings';
import type { WizardStepDef } from '@/components/wizardSteps';
import type { CatalogCurrencyData } from '@/schemas/catalogs';
import { type ListingWizardStep, listingWizardSteps } from './wizardSteps';

export interface VariantLabel {
  code: string;
  facets?: string;
}

export interface AddListingsWizard {
  binding: CatalogsBinding;
  catalogId: string;
  catalogName: string;
  currencies: CatalogCurrencyData[];
  // False when the catalog declares no currency — the wizard then stops at the variants step
  canPrice: boolean;
  steps: WizardStepDef<ListingWizardStep>[];

  step: ListingWizardStep;
  position: number;
  isLast: boolean;
  canAdvance: boolean;

  offeringId: string;
  offeringName: string;
  variantIds: string[];
  currencyCode?: CurrencyCode;
  labels: Record<string, VariantLabel>;

  selectOffering: (offeringId: string, offeringName: string) => void;
  selectVariants: (variantIds: string[]) => void;
  selectCurrency: (currencyCode: CurrencyCode | undefined) => void;
  rememberLabels: (entries: Record<string, VariantLabel>) => void;
  dropVariant: (offeringVariantId: string) => void;
  goNext: () => void;
  goBack: () => void;
}

const AddListingsContext = createContext<AddListingsWizard | undefined>(undefined);

interface AddListingsProviderProps {
  binding: CatalogsBinding;
  catalogId: string;
  catalogName: string;
  currencies: CatalogCurrencyData[];
  children: React.ReactNode;
}

// Owns the wizard's state, so every step reads it from here rather than through props
export const AddListingsProvider: React.FC<AddListingsProviderProps> = ({
  binding,
  catalogId,
  catalogName,
  currencies,
  children,
}) => {
  const [step, setStep] = useState<ListingWizardStep>('offering');
  const [offeringId, setOfferingId] = useState('');
  const [offeringName, setOfferingName] = useState('');
  const [variantIds, setVariantIds] = useState<string[]>([]);
  // The one currency, when there is only one: a field with one option is a question with one answer
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode | undefined>(currencies[0]?.currencyCode);
  const [labels, setLabels] = useState<Record<string, VariantLabel>>({});

  // A variant from the previous offering would be priced into a catalog its parent never reached
  const selectOffering = useCallback((id: string, name: string) => {
    setOfferingId(id);
    setOfferingName(name);
    setVariantIds([]);
  }, []);

  // Merged, never replaced: searching a picker reloads its options under a variant already carded
  const rememberLabels = useCallback(
    (entries: Record<string, VariantLabel>) => setLabels((previous) => ({ ...previous, ...entries })),
    [],
  );

  const dropVariant = useCallback(
    (offeringVariantId: string) => setVariantIds((current) => current.filter((id) => id !== offeringVariantId)),
    [],
  );

  const canPrice = currencies.length > 0;
  const steps = useMemo(() => listingWizardSteps(canPrice), [canPrice]);
  const position = steps.findIndex((entry) => entry.key === step) + 1;
  const isLast = position === steps.length;

  const goNext = useCallback(() => setStep(steps[position].key), [steps, position]);
  const goBack = useCallback(() => setStep(steps[position - 2].key), [steps, position]);

  const value = useMemo<AddListingsWizard>(
    () => ({
      binding,
      catalogId,
      catalogName,
      currencies,
      canPrice,
      steps,
      step,
      position,
      isLast,
      canAdvance: step === 'offering' ? !!offeringId : variantIds.length > 0,
      offeringId,
      offeringName,
      variantIds,
      currencyCode,
      labels,
      selectOffering,
      selectVariants: setVariantIds,
      selectCurrency: setCurrencyCode,
      rememberLabels,
      dropVariant,
      goNext,
      goBack,
    }),
    [
      binding,
      catalogId,
      catalogName,
      currencies,
      canPrice,
      steps,
      step,
      position,
      isLast,
      offeringId,
      offeringName,
      variantIds,
      currencyCode,
      labels,
      selectOffering,
      rememberLabels,
      dropVariant,
      goNext,
      goBack,
    ],
  );

  return <AddListingsContext.Provider value={value}>{children}</AddListingsContext.Provider>;
};

// Reads the add-listings wizard; throws if used outside AddListingsProvider
export function useAddListingsWizard(): AddListingsWizard {
  const ctx = useContext(AddListingsContext);
  if (!ctx) {
    throw new Error('useAddListingsWizard must be used within an AddListingsProvider');
  }
  return ctx;
}
