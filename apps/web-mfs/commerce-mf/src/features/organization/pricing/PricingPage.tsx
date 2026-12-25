import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { Button } from '@vritti/quantum-ui/Button';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Sparkles } from 'lucide-react';
import { useAddPricingStarterSetup } from '@/hooks/organization/pricing';
import { PriceElementsTab } from './tabs/PriceElementsTab';
import { PriceListsTab } from './tabs/PriceListsTab';
import { PricingSchemesTab } from './tabs/PricingSchemesTab';
import { SearchSequencesTab } from './tabs/SearchSequencesTab';

// How prices are worked out: the schemes, the elements they are built from, where records are searched, and price lists
export const PricingPage = () => {
  const starterMutation = useAddPricingStarterSetup();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pricing"
        description="How a price is built, step by step, for every sales organization."
        actions={
          <Button
            variant="outline"
            size="sm"
            startAdornment={<Sparkles className="size-4" />}
            permission={ORG_PRICING.schemes.add}
            isLoading={starterMutation.isPending}
            onClick={() => starterMutation.mutate()}
          >
            Add Starter Setup
          </Button>
        }
      />
      <Tabs
        tabs={[
          {
            value: 'schemes',
            label: 'Pricing Schemes',
            permission: ORG_PRICING.schemes.view,
            content: <PricingSchemesTab />,
          },
          {
            value: 'elements',
            label: 'Price Elements',
            permission: ORG_PRICING.elements.view,
            content: <PriceElementsTab />,
          },
          {
            value: 'search-sequences',
            label: 'Search Sequences',
            permission: ORG_PRICING.searchSequences.view,
            content: <SearchSequencesTab />,
          },
          {
            value: 'price-lists',
            label: 'Price Lists',
            permission: ORG_PRICING.priceLists.view,
            content: <PriceListsTab />,
          },
        ]}
      />
    </div>
  );
};
