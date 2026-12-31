import type { TreeDataItem } from '@vritti/quantum-ui/TreeView';
import type { LocationData } from '@/schemas/locations';

// Recursively converts a flat location list to a nested TreeDataItem tree, sorted by sortOrder.
export function toTreeItems(flat: LocationData[]): TreeDataItem[] {
  const childMap = new Map<string | null, LocationData[]>();

  for (const location of flat) {
    const key = location.parentId ?? null;
    const siblings = childMap.get(key) ?? [];
    siblings.push(location);
    childMap.set(key, siblings);
  }

  function build(parentId: string | null): TreeDataItem[] {
    return (childMap.get(parentId) ?? [])
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((location) => {
        const children = build(location.id);
        return {
          id: location.id,
          name: location.name,
          ...(children.length > 0 ? { children } : {}),
        } satisfies TreeDataItem;
      });
  }

  return build(null);
}
