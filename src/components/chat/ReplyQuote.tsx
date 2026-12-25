import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import type { Message } from '@/store/types';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';

const Q = metrics.quote;

type Quote = NonNullable<Message['replyTo']>;

/**
 * Quoted message (swipe-to-reply / long-press Reply) — not in Figma: a 3-wide accent bar, sender name
 * 12/semiBold and two lines of 12/regular, on a tint of the bubble it sits in.
 * `tone`: 'in' = inside a white incoming bubble, 'out' = inside a blue outgoing bubble, 'bar' = above the composer.
 */
function ReplyQuoteImpl({ quote, tone, onPress }: { quote: Quote; tone: 'in' | 'out' | 'bar'; onPress?: () => void }) {
  const { colors } = useTheme();
  const out = tone === 'out';
  const bar = tone === 'bar';
  const body = (
    <View style={[styles.box, { backgroundColor: out ? colors.quoteOutBg : bar ? colors.composerBg : colors.quoteInBg }]}>
      <View style={[styles.bar, { backgroundColor: out ? colors.quoteOutBar : colors.quoteInBar }]} />
      <View style={styles.text}>
        <Text variant="12/semiBold" color={out ? 'bubbleOutText' : bar ? 'quoteBarName' : 'quoteInName'} numberOfLines={1}>
          {quote.name}
        </Text>
        <Text variant="12/regular" color={out ? 'bubbleOutMeta' : bar ? 'textMeta' : 'quoteInText'} numberOfLines={Q.lines}>
          {quote.text}
        </Text>
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityLabel={`Reply to ${quote.name}: ${quote.text}. Double tap to show the original message`} feedback="chip" onPress={onPress}>
      {body}
    </Pressable>
  );
}

export const ReplyQuote = memo(ReplyQuoteImpl);

const styles = StyleSheet.create({
  box: { flexDirection: 'row', borderRadius: Q.radius, overflow: 'hidden' },
  bar: { width: Q.bar },
  text: { flexShrink: 1, paddingHorizontal: Q.padX, paddingVertical: Q.padY },
});
