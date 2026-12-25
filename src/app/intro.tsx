import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type ScrollViewInstance, type NativeSyntheticEvent } from 'react-native';
import { useFrameWidth } from '@/hooks/useFrameWidth';

import { Disc } from '@/components/decor/Disc';
import { GradientButton } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { introImages } from '@/theme/assets';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { palette, radius } from '@/theme/tokens';

const I = metrics.intro;

/** Copy as rendered in frames Introduce / Step 1–4. */
const STEPS = [
  { title: 'Group Chatting', body: 'Connect with multiple members in group chats.' },
  { title: 'Video And Voice Calls', body: 'Instantly connect via video and voice calls.' },
  { title: 'Message Encryption', body: 'Ensure privacy with encrypted messages.' },
  { title: 'Cross-Platform Compatibility', body: 'Access chats on any device seamlessly.' },
] as const;

export default function IntroScreen() {
  const { colors, scheme } = useTheme();
  const width = useFrameWidth();
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const setOnboarded = useSettings((s) => s.setOnboarded);

  const finish = () => {
    setOnboarded(true);
    router.replace('/login');
  };
  const next = () => {
    if (page >= STEPS.length - 1) return finish();
    scroller.current?.scrollTo({ x: (page + 1) * width, animated: true });
    setPage(page + 1);
  };
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.introBg }]}>
      <Disc
        cx={I.discCenter.x + (width - metrics.frame.width) / 2}
        cy={I.discCenter.y}
        r={I.disc.size / 2}
        strokeWidth={I.disc.stroke}
        stroke={colors.introDiscStroke}
        fill={colors.introDisc}
      />
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={StyleSheet.absoluteFill}>
        {STEPS.map((s, i) => (
          <View key={s.title} style={{ width }} accessible accessibilityLabel={`${s.title}. ${s.body}. Step ${i + 1} of 4`}>
            <Image
              source={introImages[i].source[scheme]}
              style={[styles.image, { width: introImages[i].width, height: introImages[i].height }]}
              contentFit="contain"
            />
            <View style={styles.content}>
              <Text variant="introTitle" color="textBrand" align="center">
                {s.title}
              </Text>
              <Text variant="18/regular" color="textBrand" align="center" style={styles.body}>
                {s.body}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.cta}>
        <GradientButton title="Get started" onPress={finish} />
      </View>

      <View style={styles.control}>
        <Pressable accessibilityLabel="Skip introduction" onPress={finish} hitSlop={12} style={styles.skip}>
          <Text variant="16/medium" style={{ color: palette.lightBlue[600] }}>
            Skip
          </Text>
        </Pressable>
        <View style={styles.dots} accessibilityRole="adjustable" accessibilityValue={{ min: 1, max: 4, now: page + 1 }}>
          {STEPS.map((s, i) => (
            <View key={s.title} style={i === page ? styles.dotActive : styles.dot} />
          ))}
        </View>
        <Pressable accessibilityLabel={page === STEPS.length - 1 ? 'Finish introduction' : 'Next step'} onPress={next} style={styles.next}>
          <Text variant="16/medium" style={{ color: palette.lightBlue[900] }}>
            Next
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { position: 'absolute', top: I.imageTop, alignSelf: 'center' },
  content: { position: 'absolute', top: I.titleTop, left: metrics.frame.margin, right: metrics.frame.margin },
  body: { marginTop: I.descGap },
  cta: { position: 'absolute', top: I.ctaTop, left: metrics.frame.margin, right: metrics.frame.margin },
  control: {
    position: 'absolute',
    top: I.controlTop,
    left: 0,
    right: metrics.frame.margin,
    height: metrics.buttonRound.size,
    flexDirection: 'row',
    alignItems: 'center',
  },
  skip: { position: 'absolute', left: I.skipLeft },
  dots: { position: 'absolute', left: 0, right: -metrics.frame.margin, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  dot: {
    width: I.dot.inactive,
    height: I.dot.inactive,
    borderRadius: radius.full,
    marginHorizontal: I.dot.inactiveMargin,
    backgroundColor: palette.lightBlue[300],
  },
  dotActive: {
    width: I.dot.activeOuter,
    height: I.dot.activeOuter,
    borderRadius: radius.full,
    marginHorizontal: I.dot.activeMargin,
    borderWidth: I.dot.border,
    borderColor: palette.lightBlue[300],
    backgroundColor: palette.lightBlue[500],
  },
  next: {
    position: 'absolute',
    right: 0,
    width: metrics.buttonRound.size,
    height: metrics.buttonRound.size,
    borderRadius: radius.full,
    backgroundColor: palette.lightBlue[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
