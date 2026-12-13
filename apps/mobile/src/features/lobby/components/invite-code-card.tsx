import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { haptics } from '@/lib/haptics';
import { AppText, Button, Card, radius, spacing } from '@/ui';
import { CodeCells } from './code-cells';
import { useTranslation } from 'react-i18next';

const COPIED_FOR_MS = 2_000;

export function InviteCodeCard({ code }: { code: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await Clipboard.setStringAsync(code);
    haptics.success();
    setCopied(true);
  };

  const share = () =>
    Share.share({ message: t('lobby.code.shareMessage', { code }) });

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <AppText variant="eyebrow" tone="muted">
          {t('lobby.code.eyebrow')}
        </AppText>
        <AppText tone="muted">{t('lobby.code.shareHint')}</AppText>
      </View>
      <Pressable
        onPress={() => void copy()}
        accessibilityRole="button"
        accessibilityLabel={t('lobby.code.tapToCopy', { code })}
      >
        <CodeCells code={code} />
      </Pressable>

      <View style={styles.actions}>
        <Button
          title={copied ? t('lobby.code.copied') : t('lobby.code.copy')}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant="secondary"
          compact
          onPress={() => void copy()}
          style={styles.action}
        />
        <Button
          title={t('lobby.code.share')}
          icon="share-outline"
          variant="secondary"
          compact
          onPress={() => void share()}
          style={styles.action}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  // The same card as the join screen, where the code is typed.
  card: { borderRadius: 28, padding: spacing.xl - 4, gap: spacing.lg },
  heading: { gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, minHeight: 44, borderRadius: radius.lg },
});
