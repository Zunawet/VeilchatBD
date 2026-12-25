import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { CountryPicker } from '@/components/auth/CountryPicker';
import { Flag } from '@/components/auth/Flag';
import { Icon } from '@/components/icons/Icon';
import { FormField } from '@/components/ui/FormField';
import { PillButtons } from '@/components/ui/PillButtons';
import { Pressable } from '@/components/ui/Pressable';
import { Sheet } from '@/components/ui/Sheet';
import { useOpenSession } from '@/hooks/useOpenSession';
import { Text } from '@/components/ui/Text';
import { GENDERS, type Gender } from '@/p2p/identity';
import { updateMyProfile } from '@/p2p/engine';
import { getAccount } from '@/auth/account';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { layers, radius, shadows, typography } from '@/theme/tokens';
import { formatBirthday, maskBirthday, parseBirthday, toIso } from '@/utils/date';
import { cleanNational, countryByCode, formatNational, isValidNational, toE164 } from '@/utils/phone';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

const S = metrics.sheet;
const F = metrics.addFriend.field;

/** Profile _ Edit: Name · Phone Number · Gender · Birthday · Email (read-only: it is the sign-in address). */
export function EditProfileSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const me = useIdentity((s) => s.identity);
  // a fresh form (from the saved values) on every open; kept mounted while the sheet slides out
  const session = useOpenSession(visible);
  return (
    <Sheet visible={visible} title="Edit Profile" onClose={onClose}>
      {me ? <Form key={session} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Form({ onClose }: { onClose: () => void }) {
  const { colors, scheme } = useTheme();
  const me = useIdentity((s) => s.identity);
  const update = useIdentity((s) => s.update);
  const savedCountry = useSettings((s) => s.country);
  const parsed = me?.phone ? parsePhoneNumberFromString(me.phone) : undefined;
  const [country, setCountry] = useState<CountryCode>(parsed?.country ?? savedCountry);
  const [digits, setDigits] = useState(parsed?.nationalNumber ?? '');
  const [name, setName] = useState(me?.displayName ?? '');
  const [gender, setGender] = useState<Gender | undefined>(me?.gender);
  const [birthday, setBirthday] = useState(formatBirthday(me?.birthday));
  const [picker, setPicker] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [iosDate, setIosDate] = useState(false);
  const [busy, setBusy] = useState(false);
  const c = countryByCode(country);

  const nameErr = name.trim() ? undefined : 'Enter your name';
  const phoneErr = digits && !isValidNational(country, digits) ? `Not a valid ${c.name} number` : undefined;
  const birthIso = birthday ? parseBirthday(birthday) : '';
  const birthErr = birthIso === null ? 'Use dd/mm/yyyy' : undefined;
  const invalid = !!(nameErr || phoneErr || birthErr);

  const pickDate = () => {
    const value = birthIso ? new Date(birthIso) : new Date(2000, 0, 1);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value, mode: 'date', maximumDate: new Date(), onChange: (e, d) => e.type === 'set' && d && setBirthday(formatBirthday(toIso(d))) });
    } else setIosDate(true);
  };

  const save = async () => {
    if (!me || invalid) return;
    setBusy(true);
    const displayName = name.trim().slice(0, 64);
    const phone = digits ? (toE164(country, digits) ?? undefined) : undefined;
    update({ displayName, phone, gender, birthday: birthIso || undefined });
    // contacts see the new name / number on the next hello; Firebase keeps the display name in sync
    await Promise.all([updateMyProfile({ name: displayName, phone, email: me.email || undefined }), getAccount()?.setDisplayName(displayName).catch(() => undefined)]);
    setBusy(false);
    onClose();
  };

  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.fields} bounces={false}>
        <FormField inSheet label="Name" value={name} onChangeText={setName} maxLength={64} autoCapitalize="words" error={name ? undefined : nameErr} textContentType="name" />

        <View>
          <Text variant="14/regular" color="fieldLabel" style={styles.label}>
            Phone Number
          </Text>
          <View style={[styles.box, { borderColor: phoneErr ? colors.otpLineError : colors.sheetFieldBorder }]}>
            <Pressable accessibilityLabel={`Country: ${c.name}, plus ${c.dial}. Change country`} feedback="chip" onPress={() => setPicker(true)} style={styles.country}>
              <Flag country={c} />
              <Icon name="Outline_AltArrowDown" size={metrics.buttonMd.icon} color={colors.icon} />
            </Pressable>
            <Text variant="16/regular" style={[styles.dial, { color: colors.dialCode }]}>
              (+{c.dial})
            </Text>
            <TextInput
              value={formatNational(country, digits)}
              onChangeText={(t) => setDigits(cleanNational(t))}
              keyboardType="phone-pad"
              accessibilityLabel="Phone number"
              placeholder="Optional"
              placeholderTextColor={colors.fieldPlaceholder}
              style={[typography['16/regular'], styles.input, { color: colors.fieldText }]}
            />
          </View>
          {phoneErr ? (
            <Text variant="12/regular" color="errorText" accessibilityLiveRegion="polite" style={styles.err}>
              {phoneErr}
            </Text>
          ) : null}
        </View>

        <View style={styles.genderWrap}>
          <FormField inSheet label="Gender" value={gender ?? 'Select'} trailing="Outline_AltArrowDown" onPressField={() => setGenderOpen((v) => !v)} />
          {genderOpen ? (
            <Animated.View entering={FadeInDown.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)} style={[styles.menu, { backgroundColor: colors.popupBg }]} accessibilityRole="menu">
              {GENDERS.map((g) => (
                <Pressable
                  key={g}
                  accessibilityLabel={g}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: g === gender }}
                  feedback="row"
                  onPress={() => {
                    setGender(g);
                    setGenderOpen(false);
                  }}
                  style={[styles.menuItem, g === gender ? { backgroundColor: colors.popupItemPressed } : null]}>
                  <Text variant="16/regular">{g}</Text>
                </Pressable>
              ))}
            </Animated.View>
          ) : null}
        </View>

        {Platform.OS === 'web' ? (
          <FormField inSheet label="Birthday" value={birthday} onChangeText={(t) => setBirthday(maskBirthday(t))} placeholder="dd/mm/yyyy" keyboardType="number-pad" trailing="Outline_CalendarMinimalistic" error={birthErr} />
        ) : (
          <FormField inSheet label="Birthday" value={birthday || 'dd/mm/yyyy'} trailing="Outline_CalendarMinimalistic" onPressField={pickDate} />
        )}
        {iosDate ? (
          <DateTimePicker
            value={birthIso ? new Date(birthIso) : new Date(2000, 0, 1)}
            mode="date"
            display="inline"
            maximumDate={new Date()}
            themeVariant={scheme}
            onChange={(_, d) => {
              setIosDate(false);
              if (d) setBirthday(formatBirthday(toIso(d)));
            }}
          />
        ) : null}

        <FormField inSheet label="Email" value={me?.email ?? ''} editable={false} accessibilityHint="Your sign-in email can’t be changed here" />
      </ScrollView>
      <View style={styles.buttons}>
        <PillButtons cancel="Cancel" confirm="Save" onCancel={onClose} onConfirm={() => void save()} disabled={invalid} busy={busy} />
      </View>
      <CountryPicker visible={picker} selected={c} onSelect={(next) => { setCountry(next.code); setPicker(false); }} onClose={() => setPicker(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  fields: { paddingHorizontal: metrics.frame.margin, paddingTop: S.titleToFirst, gap: S.sectionGap },
  label: { marginBottom: S.labelToField, lineHeight: S.labelLine },
  box: { height: F.height, borderWidth: F.border, borderRadius: F.radius, paddingHorizontal: F.padX, flexDirection: 'row', alignItems: 'center' },
  country: { flexDirection: 'row', alignItems: 'center', gap: metrics.settings.dropdown.gap },
  dial: { marginLeft: F.padX },
  input: { flex: 1, marginLeft: F.padX, padding: 0, outlineWidth: 0 },
  err: { marginTop: metrics.auth.field.hintTop },
  genderWrap: { zIndex: layers.dropdown },
  menu: { position: 'absolute', top: '100%', left: 0, right: 0, marginTop: S.menuGap, borderRadius: radius.md, boxShadow: shadows.popup, padding: metrics.chats.popup.pad / 2 },
  menuItem: { height: metrics.chats.popup.item, borderRadius: metrics.chats.popup.itemRadius, paddingHorizontal: F.padX, justifyContent: 'center' },
  buttons: { marginTop: S.buttonsTop },
});
