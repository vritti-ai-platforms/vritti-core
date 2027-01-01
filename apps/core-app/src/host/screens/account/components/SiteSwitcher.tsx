import { BottomSheet, type BottomSheetRef } from '@vritti/quantum-ui-native/BottomSheet';
import { SectionHeader } from '@vritti/quantum-ui-native/Label';
import { ListGroup, ListItem } from '@vritti/quantum-ui-native/ListItem';
import { RadioGroup, type RadioOption } from '@vritti/quantum-ui-native/RadioGroup';
import { Text } from '@vritti/quantum-ui-native/Text';
import { useMemo, useRef } from 'react';
import { View } from 'react-native';
import { usePermissionContext } from '../../../providers/PermissionProvider';

// Lets the user switch the active site; the switcher sheet only opens when there's more than one.
export const SiteSwitcher = () => {
  const { sites, selectedSiteId, selectSite } = usePermissionContext();
  const sheetRef = useRef<BottomSheetRef>(null);

  const options = useMemo<RadioOption[]>(
    () =>
      sites.map((site) => ({
        value: site.id,
        label: site.name,
        description: [site.code, site.timezone].filter(Boolean).join(' · ') || undefined,
      })),
    [sites],
  );

  if (sites.length === 0) return null;

  const selected = sites.find((site) => site.id === selectedSiteId);
  const canSwitch = sites.length > 1;

  const handleSelect = (siteId: string) => {
    selectSite(siteId);
    sheetRef.current?.dismiss();
  };

  return (
    <View className="gap-2">
      <SectionHeader title="Workspace" className="px-4" />
      <ListGroup>
        <ListItem
          icon={{ sfSymbol: 'building.2', materialSymbol: 'apartment' }}
          title={selected?.name ?? 'Select a site'}
          description={selected ? 'Site' : undefined}
          meta={selected?.currencyCode}
          onPress={canSwitch ? () => sheetRef.current?.present() : undefined}
        />
      </ListGroup>

      {canSwitch ? (
        <BottomSheet ref={sheetRef} detents={['auto']}>
          <View className="gap-4 px-4 pb-8 pt-2">
            <Text className="px-1 text-base font-semibold text-foreground">Switch site</Text>
            <RadioGroup
              variant="card"
              options={options}
              value={selectedSiteId ?? undefined}
              onValueChange={handleSelect}
            />
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
};
