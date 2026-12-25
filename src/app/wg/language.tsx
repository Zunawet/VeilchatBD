/** Figma "Telegram Language". */
import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { useSettings } from '@/store/settings';
import { NavBar, Row, Screen, Section } from '@/wegram/ui';

export default function WegramLanguage() {
  const language = useSettings((s) => s.language);
  return (
    <Screen>
      <NavBar title="Language" left={{ icon: 'back', label: 'Back', onPress: () => router.back() }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Section i={0} header="Interface language" footer="More languages are on the way.">
          <Row label="English" subtitle="English" check={language === 'English'} onPress={() => undefined} last />
        </Section>
      </ScrollView>
    </Screen>
  );
}
