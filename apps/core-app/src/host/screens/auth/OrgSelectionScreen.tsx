import { Avatar, AvatarFallback, AvatarImage } from '@vritti/quantum-ui-native/Avatar';
import { usePushNavigator, useTheme } from '@vritti/quantum-ui-native/hooks';
import { ListGroup, ListItem } from '@vritti/quantum-ui-native/ListItem';
import { Text } from '@vritti/quantum-ui-native/Text';
import { VapLogo } from '../../components/VapLogo';
import { useAuthFlow } from '../../providers/AuthFlowProvider';
import type { AuthRoute } from '../../routes/auth/authRoutes';
import type { LookupOrganization } from '../../services/auth';
import { AuthLayout } from './components/AuthLayout';

export const OrgSelectionScreen = () => {
  const { organizations, selectOrganization } = useAuthFlow();
  const { push } = usePushNavigator<AuthRoute>();
  const { isDark } = useTheme();

  const handleSelect = (organization: LookupOrganization) => {
    selectOrganization({
      organizationId: organization.id,
      organizationName: organization.name,
      organizationSubdomain: organization.subdomain,
    });
    push('Login');
  };

  return (
    <AuthLayout
      brand={<VapLogo height={64} />}
      title="Choose your organization"
      description="Your email can sign in to these"
    >
      <ListGroup>
        {organizations.map((organization) => {
          const logoUrl = isDark ? organization.logoDarkUrl : organization.logoLightUrl;
          return (
            <ListItem
              key={organization.id}
              title={organization.name}
              description={organization.subdomain}
              leading={
                <Avatar alt={organization.name} className="size-10">
                  {logoUrl ? <AvatarImage source={{ uri: logoUrl }} /> : null}
                  <AvatarFallback>
                    <Text className="text-xs font-semibold text-muted-foreground">
                      {organization.name.slice(0, 2).toUpperCase()}
                    </Text>
                  </AvatarFallback>
                </Avatar>
              }
              onPress={() => handleSelect(organization)}
            />
          );
        })}
      </ListGroup>
    </AuthLayout>
  );
};
