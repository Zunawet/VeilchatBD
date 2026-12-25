import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButtonMd } from '@/components/ui/Buttons';
import { Text } from '@/components/ui/Text';
import { Rise, Swap } from '@/motion/kit';
import { useFrameInsets } from '@/hooks/useInsets';
import { goBack } from '@/utils/nav';
import { metrics } from '@/theme/metrics';

/** Title_112: back (Button Md) · title 22/semiBold centred · optional right button (menu dots). */
export function PageHeader({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const { topShift } = useFrameInsets();
  return (
    <View style={[styles.row, { marginTop: metrics.page.headerTop + topShift }]}>
      <Rise dx={-10} dy={0} duration={300}>
        <IconButtonMd icon="Outline_ArrowLeft" label="Back" onPress={onBack ?? (() => goBack('/more'))} />
      </Rise>
      <Rise delay={60} dy={6} duration={320} style={styles.titleBox}>
        <Swap k={title}>
          <Text variant="22/semiBold" color="textTitle" accessibilityRole="header" numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </Swap>
      </Rise>
      {right ? <Rise delay={100} from={0.7} dy={0} duration={260}>{right}</Rise> : <View style={styles.spacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: metrics.frame.margin, height: metrics.buttonMd.size, flexDirection: 'row', alignItems: 'center' },
  titleBox: { flex: 1 },
  title: { textAlign: 'center', top: metrics.page.titleNudge },
  spacer: { width: metrics.buttonMd.size },
});
