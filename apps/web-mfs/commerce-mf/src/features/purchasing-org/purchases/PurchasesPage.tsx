import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Button } from '@vritti/quantum-ui/Button';
import { Settings2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PurchasesTable } from '@/components/purchases/PurchasesTable';
import { binding } from './binding';

export const PurchasesPage = () => {
  const navigate = useNavigate();
  return (
    <PurchasesTable
      binding={binding}
      title="Purchases"
      description="What the purchasing organization's sites need, who supplies it, and the purchase orders it becomes"
      extraActions={
        <Button
          size="sm"
          variant="outline"
          permission={PO_PURCHASES.siteRules.view}
          startAdornment={<Settings2 className="size-4" />}
          onClick={() => navigate('settings')}
        >
          Site Rules
        </Button>
      }
    />
  );
};
