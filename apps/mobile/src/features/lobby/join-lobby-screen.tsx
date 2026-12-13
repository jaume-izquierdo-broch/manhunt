import { JOIN_CODE_LENGTH, joinLobbySchema } from '@manhunt/types';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { validateForm } from '@/lib/forms';
import {
  AppText,
  Banner,
  Button,
  Card,
  Icon,
  PageHeader,
  Screen,
  radius,
  spacing,
} from '@/ui';
import {
  goToMatch,
  handleMatchEntryError,
} from '@/features/match/match-navigation';
import { ensurePreciseLocation } from '@/features/location/location-access.store';
import { CodeCells } from './components/code-cells';
import { useJoinLobby } from './lobby.queries';
import { useTranslation } from 'react-i18next';

/** Codes only have letters and digits; anything else (spaces, dashes) is dropped. */
const cleanCode = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, JOIN_CODE_LENGTH);

export function JoinLobbyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const join = useJoinLobby();
  const input = useRef<TextInputInstance>(null);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const changeCode = (text: string) => {
    setCode(cleanCode(text));
    setFieldError(undefined);
  };

  const paste = async () => {
    changeCode(await Clipboard.getStringAsync());
    input.current?.focus();
  };

  const submit = async () => {
    const result = validateForm(joinLobbySchema, { joinCode: code });
    setFieldError(result.errors.joinCode);
    if (!result.ok) return;
    if (!(await ensurePreciseLocation())) return;

    setError(null);
    try {
      const match = await join.mutateAsync(result.data.joinCode);
      goToMatch(router, match.id);
    } catch (e) {
      setError(handleMatchEntryError(router, e));
    }
  };

  // The box being typed into; none once the code is complete.
  const active =
    focused && code.length < JOIN_CODE_LENGTH ? code.length : undefined;

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title={t('join.submit')}
          icon="arrow-forward"
          iconAfter
          large
          onPress={() => void submit()}
          loading={join.isPending}
        />
      }
    >
      <PageHeader title={t('join.title')} onBack={() => router.back()} />

      <Card style={styles.card}>
        <View style={styles.heading}>
          <AppText variant="eyebrow" tone="muted">
            {t('lobby.code.eyebrow')}
          </AppText>
          <AppText tone="muted">
            {t('join.askHost', { length: JOIN_CODE_LENGTH })}
          </AppText>
        </View>

        <View>
          <CodeCells code={code} active={active} invalid={!!fieldError} />
          {/* Invisible, on top of the boxes: tapping them types here. */}
          <TextInput
            ref={input}
            value={code}
            onChangeText={changeCode}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={t('lobby.code.label')}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={JOIN_CODE_LENGTH}
            autoFocus
            caretHidden
            contextMenuHidden
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            style={styles.input}
          />
        </View>
        {fieldError ? (
          <AppText variant="caption" tone="danger">
            {fieldError}
          </AppText>
        ) : null}

        <Button
          title={t('join.paste')}
          icon="clipboard-outline"
          variant="secondary"
          onPress={() => void paste()}
          style={styles.paste}
        />
      </Card>

      <View style={styles.hint}>
        <Icon name="information-circle-outline" size={20} color="textMuted" />
        <AppText tone="muted" style={styles.hintText}>
          {t('join.hint')}
        </AppText>
      </View>

      {error ? <Banner tone="danger" message={error} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, padding: spacing.xl - 4, gap: spacing.lg },
  heading: { gap: spacing.xs },
  input: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent' },
  paste: { alignSelf: 'flex-start', borderRadius: radius.lg },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  hintText: { flex: 1, fontSize: 15, lineHeight: 20 },
});
