import { Badge } from '@vritti/quantum-ui/Badge';
import { type ColumnDef, CurrencyCell, DateCell, DateTimeCell, StringCell } from '@vritti/quantum-ui/DataTable';
import { PRICE_SOURCE_LABELS, type SupplierItemPriceRow } from '@/schemas/suppliers';

// The data columns of a supplier item's price table: the purchasing organization's prices, for every site or one, with
// the price's figures and its validity each under a group header
export function supplierPriceColumns<TRow extends SupplierItemPriceRow>({
  showMrp,
}: {
  showMrp: boolean;
}): ColumnDef<TRow>[] {
  const mrpColumn: ColumnDef<TRow> = {
    accessorKey: 'mrp',
    header: 'MRP',
    size: 100,
    enableSorting: false,
    cell: ({ row }) => <CurrencyCell value={row.original.mrp} />,
  };
  return [
    {
      accessorKey: 'siteName',
      header: 'Site',
      size: 140,
      enableSorting: false,
      cell: ({ row }) =>
        row.original.siteName ? (
          <StringCell value={row.original.siteName} />
        ) : (
          <Badge variant="outline">Every site</Badge>
        ),
    },
    {
      id: 'price',
      header: 'Price',
      columns: [
        {
          accessorKey: 'unitPrice',
          header: 'Unit',
          size: 110,
          meta: { label: 'Unit Price' },
          cell: ({ row }) => <CurrencyCell value={row.original.unitPrice} />,
        },
        ...(showMrp ? [mrpColumn] : []),
        {
          accessorKey: 'scheme',
          header: 'Scheme',
          size: 90,
          enableSorting: false,
          cell: ({ row }) => {
            const { schemeBuyQty, schemeFreeQty } = row.original;
            return schemeBuyQty && schemeFreeQty ? (
              <span className="font-mono">
                {schemeBuyQty}+{schemeFreeQty}
              </span>
            ) : (
              'None'
            );
          },
        },
      ],
    },
    {
      id: 'validity',
      header: 'Validity',
      columns: [
        {
          accessorKey: 'validFrom',
          header: 'From',
          size: 110,
          meta: { label: 'Valid From' },
          cell: ({ row }) => <DateCell value={row.original.validFrom} />,
        },
        {
          accessorKey: 'validTo',
          header: 'To',
          size: 120,
          meta: { label: 'Valid To' },
          cell: ({ row }) =>
            row.original.validTo ? (
              <DateCell value={row.original.validTo} />
            ) : (
              <Badge variant="outline">Open-ended</Badge>
            ),
        },
      ],
    },
    {
      accessorKey: 'source',
      header: 'Source',
      size: 120,
      cell: ({ row }) => <Badge variant="secondary">{PRICE_SOURCE_LABELS[row.original.source]}</Badge>,
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      size: 180,
      meta: { hidden: true },
      cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
    },
  ];
}
