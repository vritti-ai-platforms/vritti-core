import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { PushNavigator, type PushScreenConfig } from '@vritti/quantum-ui-native/PushNavigator';
import { ScreenHeader } from '@vritti/quantum-ui-native/ScreenHeader';
// Side-effect: registers how measures are identified in the Apollo cache, before any screen queries.
import './cache';
import { UomMeasureDetail } from './screens/UomMeasureDetailScreen';
import { UomMeasuresList } from './screens/UomMeasuresListScreen';
import type { UomRoute } from './types';

const screens: ReadonlyArray<PushScreenConfig<UomRoute>> = [
  {
    name: 'UomMeasuresList',
    component: UomMeasuresList,
    header: () => (
      <ScreenHeader
        title="Units of Measure"
        subtitle="What you weigh, measure and pack in"
        searchable
        searchPlaceholder="Search measures"
        createLabel="Add measure"
        createPermission={ORG_UOM.measures.add}
      />
    ),
  },
  {
    name: 'UomMeasureDetail',
    component: UomMeasureDetail,
    headerShown: true,
    title: 'Units',
  },
];

export default function UomScreen() {
  return <PushNavigator<UomRoute> initialRoute="UomMeasuresList" screens={screens} />;
}
