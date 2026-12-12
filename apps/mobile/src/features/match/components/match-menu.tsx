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

const BUTTON_SIZE = 44;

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
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const endMatch = useConfirmEndMatch(match.id);
  const leave = useLeaveMatch(match.id);
  const setCurrentMatch = useSetCurrentMatch();

  const confirmLeave = () =>
    Alert.alert(
      'Leave the match?',
      "You'll be out of the game, and free to join another one.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave match',
          style: 'destructive',
          onPress: async () => {
            try {
              await leave.mutateAsync();
              // Cleared first, or the home would send you back to the match.
              setCurrentMatch(null);
              goHome(router);
            } catch (error) {
              Alert.alert('Could not leave the match', errorMessage(error));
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
  const label = isHost ? 'End match' : 'Leave match';

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Match menu"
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
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.backdrop}
          accessibilityLabel="Close the menu"
          onPress={() => setOpen(false)}
        >
          <View
            style={[
              styles.menu,
              {
                top: insets.top + spacing.md + BUTTON_SIZE + spacing.xs,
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
