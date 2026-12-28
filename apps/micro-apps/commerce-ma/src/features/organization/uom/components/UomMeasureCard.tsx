import { Badge } from '@vritti/quantum-ui-native/Badge';
import { CardPressable } from '@vritti/quantum-ui-native/CardPressable';
import { Text } from '@vritti/quantum-ui-native/Text';
import { View } from 'react-native';
import type { UomMeasure } from '../../../../types/uom-measures';

interface UomMeasureCardProps {
  measure: UomMeasure;
  onPress: () => void;
}

// A measure with how many of its units are on
export function UomMeasureCard({ measure, onPress }: UomMeasureCardProps) {
  return (
    <CardPressable className="p-4" onPress={onPress}>
      <View className="flex-row items-center gap-2">
        <Text className="min-w-0 flex-1 text-base font-bold text-foreground" numberOfLines={1}>
          {measure.name}
        </Text>
        {measure.standardCode === null ? (
          <Badge variant="outline">
            <Text className="text-xs text-foreground">Your own</Text>
          </Badge>
        ) : null}
        {measure.unitsOn > 0 ? (
          <Badge variant="secondary">
            <Text className="text-xs font-semibold text-secondary-foreground">{measure.unitsOn} on</Text>
          </Badge>
        ) : null}
      </View>
    </CardPressable>
  );
}
