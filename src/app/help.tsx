import { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { PageHeader } from '@/components/PageHeader';
import { Pressable } from '@/components/ui/Pressable';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { FAQ, FAQ_TOPICS, type Faq, type FaqTopic } from '@/data/faq';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { Rise } from '@/motion/kit';
import { palette, radius, spacing, shadows, states, typography } from '@/theme/tokens';

const H = metrics.help;
const F = metrics.addFriend.field;
const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';
const SUPPORT_PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE ?? '';

/** Frames: Help Center_4 + Help Center _ Detail (sheet). */
export default function HelpScreen() {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<FaqTopic>('General');
  const [open, setOpen] = useState<Faq | null>(null);
  // the last opened answer stays rendered while the sheet slides out
  const [shown, setShown] = useState<Faq | null>(null);
  if (open && open !== shown) setShown(open);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    // searching looks across every topic; otherwise show the selected chip
    if (q) return FAQ.filter((f) => [f.q, f.intro, ...(f.steps ?? []), f.outro].join(' ').toLowerCase().includes(q));
    return FAQ.filter((f) => f.topic === topic);
  }, [query, topic]);

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Help Center" />
      <View style={[styles.search, { borderColor: colors.fieldBorder }]}>
        <Icon name="Outline_Magnifer" size={metrics.buttonMd.icon} color={colors.searchIcon} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor={colors.fieldPlaceholder}
          accessibilityLabel="Search help articles"
          style={[typography['16/regular'], styles.input, { color: colors.fieldText }, query ? null : { opacity: states.placeholderOpacity }]}
        />
        <Pressable
          accessibilityLabel={`Topic: ${topic}. Show next topic`}
          feedback="chip"
          hitSlop={spacing[3]}
          onPress={() => {
            setQuery('');
            setTopic((t) => FAQ_TOPICS[(FAQ_TOPICS.indexOf(t) + 1) % FAQ_TOPICS.length]);
          }}>
          <Icon name="Outline_Tuning2" size={metrics.buttonMd.icon} color={colors.icon} />
        </Pressable>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FAQ_TOPICS.map((t) => {
            const on = t === topic && !query;
            return (
              <Pressable
                key={t}
                accessibilityLabel={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                feedback="chip"
                onPress={() => {
                  setQuery('');
                  setTopic(t);
                }}
                style={[styles.chip, { backgroundColor: on ? colors.accent : colors.chipBg }]}>
                {on ? (
                  <Rise from={0.7} dy={0} duration={200}>
                    <Icon name="Outline_Check" size={H.checkIcon} color={colors.onPrimary} />
                  </Rise>
                ) : null}
                <Text variant="16/regular" color={on ? 'onPrimary' : 'chipText'}>
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {list.length === 0 ? (
          <Text variant="16/regular" color="textMuted" align="center" accessibilityLiveRegion="polite">
            No articles match “{query}”
          </Text>
        ) : (
          list.map((f, i) => (
            <Animated.View key={`${topic}-${f.q}`} entering={FadeInDown.delay(Math.min(i, motion.staggerMax) * motion.stagger).duration(motion.bubble)}>
              <Pressable accessibilityLabel={f.q} accessibilityHint="Opens the answer" feedback="row" onPress={() => setOpen(f)} style={styles.row}>
                <Text variant="16/semiBold" color="helpText" style={styles.q}>
                  {f.q}
                </Text>
                <Icon name="Outline_AltArrowRight" size={H.chevron} color={colors.helpText} />
              </Pressable>
            </Animated.View>
          ))
        )}
      </ScrollView>
      <ContactButtons />
      <Sheet visible={!!open} title="Help" onClose={() => setOpen(null)} top={H.sheetTop}>
        {shown ? <Answer faq={shown} /> : null}
        <ContactButtons />
      </Sheet>
    </View>
  );
}

function Answer({ faq }: { faq: Faq }) {
  return (
    <ScrollView contentContainerStyle={styles.answer}>
      <Text variant="16/semiBold">{faq.q}</Text>
      {faq.intro ? <Text variant="16/regular">{faq.intro}</Text> : null}
      {faq.steps?.map((s, i) => (
        <View key={i} style={styles.step}>
          <Text variant="16/regular" style={styles.stepNo}>
            {i + 1}.
          </Text>
          <Text variant="16/regular" style={layoutStyles.fill}>
            {s}
          </Text>
        </View>
      ))}
      {faq.outro ? <Text variant="16/regular">{faq.outro}</Text> : null}
    </ScrollView>
  );
}

/** floating mail + phone buttons; shown only when a support address / number is configured */
function ContactButtons() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  if (!SUPPORT_EMAIL && !SUPPORT_PHONE) return null;
  return (
    <Animated.View entering={FadeIn.duration(motion.screen)} style={[styles.fabs, { bottom: H.fabBottom + bottom }]}>
      {SUPPORT_EMAIL ? (
        <Pressable accessibilityLabel="Email support" haptic feedback="chip" onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Veilchat%20help`)} style={[styles.fab, { backgroundColor: colors.accent }]}>
          <Icon name="Bold_Letter" size={metrics.buttonMd.icon} color={colors.onPrimary} />
        </Pressable>
      ) : null}
      {SUPPORT_PHONE ? (
        <Rise from={0.8} dy={0} delay={120} duration={280}>
          <Pressable accessibilityLabel="Call support" haptic feedback="chip" onPress={() => void Linking.openURL(`tel:${SUPPORT_PHONE}`)} style={[styles.fab, { backgroundColor: palette.green[500] }]}>
            <Icon name="Outline_PhoneCalling" size={metrics.buttonMd.icon} color={colors.onPrimary} />
          </Pressable>
        </Rise>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: H.searchGap,
    marginHorizontal: metrics.frame.margin,
    height: F.height,
    borderWidth: F.border,
    borderRadius: F.radius,
    paddingHorizontal: F.padX,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: { flex: 1, marginLeft: metrics.sheet.searchGap, marginRight: F.numberGap, padding: 0, outlineWidth: 0 },
  chips: { marginTop: H.chipsGap, paddingHorizontal: metrics.frame.margin, gap: H.chipGap },
  chip: { height: H.chip, borderRadius: radius.sm, paddingHorizontal: H.chipPadX, flexDirection: 'row', alignItems: 'center', gap: H.checkGap },
  list: { paddingTop: H.listGap, paddingHorizontal: metrics.frame.margin, paddingBottom: metrics.page.bottomPad + H.fab * 2, gap: H.rowGap },
  row: { flexDirection: 'row', alignItems: 'center' },
  q: { flex: 1, marginRight: H.chevronGap, lineHeight: H.qLine },
  answer: { paddingHorizontal: metrics.frame.margin, paddingTop: metrics.sheet.titleToFirst, paddingBottom: metrics.page.bottomPad + H.fab * 2, gap: metrics.textPage.paraGap / 2 },
  step: { flexDirection: 'row' },
  stepNo: { width: metrics.buttonMd.icon },
  fabs: { position: 'absolute', right: metrics.frame.margin, gap: H.fabGap },
  fab: { width: H.fab, height: H.fab, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', boxShadow: shadows.s2 },
});
