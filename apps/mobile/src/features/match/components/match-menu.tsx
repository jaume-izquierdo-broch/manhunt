import type { MatchDto } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/http/api-error';
import { AppText, Icon, radius, spacing, useThemeColors } from '@/ui';
import { goHome } from '../match-navigation';
import { useLeaveMatch, useSetCurrentMatch } from '../match.queries';
import { useConfirmEndMatch } from './end-match-button';
import { useTranslation } from 'react-i18next';

const BUTTON_SIZE = 44;
/** Where the button ends, below the top of the safe area: the HUD card puts it 24 down. */
const BUTTON_BOTTOM = spacing.xl + BUTTON_SIZE;

/**
 * The three dots of the match screens. Their only options: the host ends the
 * match for everyone; anyone else leaves it.
 */
export function MatchMenu({
  match,
  isHost,
}: {
  match: MatchDto;
  isHost: boolean;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const endMatch = useConfirmEndMatch(match.id);
  const leave = useLeaveMatch(match.id);
  const setCurrentMatch = useSetCurrentMatch();

  const confirmLeave = () =>
    Alert.alert(
      t('match.leave.confirmTitle'),
      t('match.leave.confirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('match.leave.button'),
          style: 'destructive',
          onPress: async () => {
            try {
              await leave.mutateAsync();
              // Cleared first, or the home would send you back to the match.
              setCurrentMatch(null);
              goHome(router);
            } catch (error) {
              Alert.alert(t('match.leave.failed'), errorMessage(error));
            }
          },
        },
      ],
    );

  const choose = () => {
    setOpen(false);
    if (isHost) endMatch.confirm();
    else confirmLeave();
  };
  const label = isHost ? t('match.end.button') : t('match.leave.button');

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('match.menu.label')}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Icon name="ellipsis-horizontal" size={22} color="text" />
      </Pressable>

      <Modal
        visible={open}
        transparent
        // Same coordinates as the screen (status bar included), so the menu lines up with the button.
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          accessibilityLabel={t('match.menu.close')}
          onPress={() => setOpen(false)}
        >
          <View
            style={[
              styles.menu,
              {
                top: insets.top + BUTTON_BOTTOM + spacing.sm,
                backgroundColor: c.surface,
                borderColor: c.border,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={choose}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <Icon
                name={isHost ? 'close-circle-outline' : 'log-out-outline'}
                size={20}
                color="danger"
              />
              <AppText tone="danger" style={styles.itemText}>
                {label}
              </AppText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: { flex: 1 },
  menu: {
    position: 'absolute',
    right: spacing.lg,
    minWidth: 180,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.xs,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
  },
  pressed: { opacity: 0.6 },
  itemText: { fontSize: 16, fontWeight: '700' },
});
