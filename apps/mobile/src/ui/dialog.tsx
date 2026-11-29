import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './app-text';
import { radius, spacing } from './theme';
import { useThemeColors } from './use-theme';

export interface DialogProps {
  title: string;
  /** Called once the dialog has finished closing, however it was closed. */
  onClose: () => void;
  /** The content. `close` fades the dialog away, like tapping outside. */
  children: (close: () => void) => ReactNode;
}

/**
 * A small window near the top of the screen, for typing something short. The
 * keyboard opens below it, so it never has to move out of the way.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  // 0 = hidden, 1 = shown. Drives both the backdrop and the window.
  const [shown] = useState(() => new Animated.Value(0));
  const [drop] = useState(() =>
    shown.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }),
  );

  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [shown]);

  // Closing twice restarts the animation; only the one that finishes counts.
  const close = () => {
    Animated.timing(shown, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => finished && onClose());
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: c.overlay, opacity: shown },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close"
          onPress={close}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.window,
          {
            marginTop: insets.top + spacing.xxl * 2,
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: shown,
            transform: [{ translateY: drop }],
          },
        ]}
      >
        <AppText variant="subtitle" accessibilityRole="header">
          {title}
        </AppText>
        {children(close)}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  window: {
    marginHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.lg,
  },
});
