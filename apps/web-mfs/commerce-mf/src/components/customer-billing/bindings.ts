import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { AxiosError } from 'axios';

// What a workspace gives the shared customer invoice screens: its permission codes, the saved state prefix of its tables
// and how it downloads an invoice's PDF
export interface CustomerBillingBinding {
  viewPermission: string;
  // Who may see what was settled; null where the workspace never sees settlements
  settlementsViewPermission: string | null;
  tableSlugPrefix: string;
  useDownloadPdf: (
    options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
  ) => UseMutationResult<Blob, AxiosError, string>;
}
