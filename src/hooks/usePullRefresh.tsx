import { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';

import { refreshInbox } from '@/p2p/engine';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Pull-to-refresh for the Chats / Groups lists (not in Figma): re-syncs the relay inbox and retries the
 * outbox. Spinner in the Figma accent; native only (react-native-web has no pull gesture).
 */
export function usePullRefresh() {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshInbox();
    } finally {
      setRefreshing(false);
    }
  }, []);
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      tintColor={colors.accent}
      colors={[colors.accent]}
      progressBackgroundColor={colors.popupBg}
      accessibilityLabel="Pull to refresh"
    />
  );
}
