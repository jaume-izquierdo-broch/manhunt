import { type Language, LANGUAGES } from '@manhunt/types';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { LANGUAGE_NAMES } from '@/i18n';
import { AppText, Icon, Sheet, radius, spacing, useThemeColors } from '@/ui';

/** The languages the app comes in, each in its own words; the current one ticked. */
export function LanguageSheet({
  current,
  onChoose,
  onClose,
}: {
  current: Language;
  onChoose: (language: Language) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const c = useThemeColors();
  return (
    <Sheet title={t('settings.language')} onClose={onClose}>
      {(close) => (
        <View
          style={[
            styles.list,
            { backgroundColor: c.surfaceAlt, borderColor: c.border },
          ]}
          accessibilityRole="radiogroup"
        >
          {LANGUAGES.map((language, i) => {
            const selected = language === current;
            return (
              <Pressable
                key={language}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  onChoose(language);
                  close();
                }}
                style={({ pressed }) => [
                  styles.row,
                  i > 0 && {
                    borderTopColor: c.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <AppText
                  style={[styles.name, selected && styles.selected]}
                  tone={selected ? 'primary' : 'default'}
                >
                  {LANGUAGE_NAMES[language]}
                </AppText>
                {selected ? (
                  <Icon name="checkmark" size={22} color="primary" />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    minHeight: 56,
  },
  name: { fontSize: 17, lineHeight: 22 },
  selected: { fontWeight: '700' },
});
