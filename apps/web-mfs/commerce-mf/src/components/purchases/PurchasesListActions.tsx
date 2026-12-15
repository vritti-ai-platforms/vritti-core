import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { setTableContext } from '@vritti/quantum-ui/DataTable';
import { filter } from '@vritti/quantum-ui/filter';
import { ListChecks } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { purchasesPath } from '@/utils/featurePaths';
import type { ProcessingPurchasesBinding } from './bindings';

interface PurchasesListActionsProps {
  binding: ProcessingPurchasesBinding;
  // The site picked in the list's context, which narrows the item list
  siteId?: string;
}

// Opens the Purchase Items list across Open purchases, narrowed to the site picked in the list when there is one
export const PurchasesListActions: React.FC<PurchasesListActionsProps> = ({ binding, siteId }) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const itemListPath = purchasesPath(useFeaturePaths(), 'items');
  const queryClient = useQueryClient();

  async function openItemList() {
    if (siteId) {
      await setTableContext(binding.processing.itemList.tableSlug, [filter('siteId').equals(siteId)]);
      queryClient.removeQueries({ queryKey: binding.processing.itemList.tableKey });
    }
    if (itemListPath) navigate(itemListPath);
  }

  return (
    <Button
      size="sm"
      variant="outline"
      permission={permissions.view}
      startAdornment={<ListChecks className="size-4" />}
      onClick={openItemList}
    >
      Item List
    </Button>
  );
};
