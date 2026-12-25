import { ORG_PEOPLE } from '@vritti/commerce-permissions/people';
import { type ColumnDef, DataTable, DateTimeCell, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Heart } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { usePersonWishlist } from '@/hooks/organization/people';
import type { PersonWishlistRow } from '@/schemas/person-shopper';

interface WishlistTabProps {
  partyId: string;
}

// What this person saved for later on a storefront
export const WishlistTab: React.FC<WishlistTabProps> = ({ partyId }) => {
  const { data: rows, isLoading } = usePersonWishlist(partyId);

  const columns = useMemo<ColumnDef<PersonWishlistRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => <StringCell value={row.original.name} />,
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Saved',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
      },
    ],
    [],
  );

  const wishlistTable = useDataTable({
    columns,
    slug: `commerce-org-person-${partyId}-wishlist`,
    label: 'saved item',
    // A plain array, like the basket — nothing here is server-paged or sorted.
    query: { data: { result: rows ?? [], count: rows?.length ?? 0 }, isLoading },
    enableRowSelection: false,
  });

  return (
    <DataTable
      table={wishlistTable}
      mode="tab"
      permission={ORG_PEOPLE.wishlist.view}
      emptyStateConfig={{
        icon: Heart,
        title: 'Nothing saved',
        description: 'This person has not saved anything for later on the storefront.',
      }}
    />
  );
};
