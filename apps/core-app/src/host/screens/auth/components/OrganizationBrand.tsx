import { DynamicIcon } from '@vritti/quantum-ui-native/DynamicIcon';
import { useTheme } from '@vritti/quantum-ui-native/hooks';
import { Text } from '@vritti/quantum-ui-native/Text';
import { Image, View } from 'react-native';
import { VapLogo } from '../../../components/VapLogo';
import type { LookupOrganization } from '../../../services/auth';

interface OrganizationBrandProps {
  organization: LookupOrganization;
}

export const OrganizationBrand = ({ organization }: OrganizationBrandProps) => {
  const { isDark } = useTheme();
  const logoUrl = isDark ? organization.logoDarkUrl : organization.logoLightUrl;

  return (
    <View className="items-center gap-2">
      {logoUrl ? (
        <Image
          source={{ uri: logoUrl }}
          style={{ width: 200, height: 80 }}
          resizeMode="contain"
          accessibilityLabel={organization.name}
        />
      ) : (
        <View className="size-16 items-center justify-center rounded-2xl bg-primary/10">
          <DynamicIcon
            icon={{ sfSymbol: 'building.2', materialSymbol: 'apartment' }}
            size={28}
            className="text-primary-ink"
          />
        </View>
      )}
      <Text className="text-center text-lg font-semibold">{organization.name}</Text>
      <View className="flex-row items-center gap-1.5">
        <Text className="text-xs text-muted-foreground">Powered by</Text>
        <VapLogo height={14} />
      </View>
    </View>
  );
};
