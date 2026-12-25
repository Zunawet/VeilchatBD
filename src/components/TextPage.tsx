import { ScrollView, StyleSheet, View } from 'react-native';

import { PageHeader } from '@/components/PageHeader';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { Rise } from '@/motion/kit';

/** Term of Service_2 / Privacy Policy layout: title bar + paragraphs. A paragraph starting with "## " is a heading. */
export function TextPage({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title={title} />
      <ScrollView contentContainerStyle={styles.content}>
        {group(paragraphs).map((g, i) => (
          <Rise key={i} i={i + 1} dy={10} style={styles.group}>
            {g.heading ? (
              <Text variant="16/semiBold" accessibilityRole="header">
                {g.heading}
              </Text>
            ) : null}
            {g.body.map((p, j) => (
              <Text key={j} variant="16/regular">
                {p}
              </Text>
            ))}
          </Rise>
        ))}
      </ScrollView>
    </View>
  );
}

type Section = { heading?: string; body: string[] };

/** "## X" starts a section; the heading hugs the paragraph under it. */
function group(paragraphs: string[]): Section[] {
  const out: Section[] = [];
  for (const p of paragraphs) {
    if (p.startsWith('## ')) out.push({ heading: p.slice(3), body: [] });
    else {
      const last = out[out.length - 1];
      if (last && last.heading !== undefined && last.body.length === 0) last.body.push(p);
      else out.push({ body: [p] });
    }
  }
  return out;
}

const styles = StyleSheet.create({
  group: { gap: metrics.textPage.headingGap },
  content: { paddingTop: metrics.textPage.top, paddingHorizontal: metrics.frame.margin, paddingBottom: metrics.page.bottomPad, gap: metrics.textPage.paraGap },
});
