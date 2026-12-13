import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { useRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { CodeCells } from '@/features/lobby/components/code-cells';
import { errorMessage } from '@/lib/http/api-error';
import { AppText, Button, Sheet, useThemeColors } from '@/ui';
import { useTranslation } from 'react-i18next';

/**
 * The hunter types the code the tagged runner shows them; the code says who
 * it is. A wrong code keeps the sheet open and the keyboard comes back to try
 * again; the right one catches the runner and closes it. It looks like the
 * runner's code card, with the digits to fill in.
 */
export function CatchCodeDialog({
  onCatch,
  onClose,
}: {
  onCatch: (code: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const input = useRef<TextInputInstance>(null);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const complete = code.length === CATCH_CODE_LENGTH;
  // The box being typed into; none once the code is complete.
  const active = focused && !complete ? code.length : undefined;

  const submit = async (close: () => void) => {
    if (!complete || sending) return;
    setSending(true);
    setError(undefined);
    try {
      await onCatch(code);
      close();
    } catch (e) {
      setError(errorMessage(e));
      setCode('');
      input.current?.focus();
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet
      title={t('match.catch.typeCode')}
      eyebrow={{ label: t('match.catch.eyebrow'), color: c.hunter }}
      onClose={onClose}
    >
      {(close) => (
        <>
          <View style={styles.code}>
            <CodeCells
              code={code}
              length={CATCH_CODE_LENGTH}
              active={active}
              invalid={!!error}
              tint={c.hunter}
            />
            {/* Invisible, on top of the boxes: tapping them types here. */}
            <TextInput
              ref={input}
              value={code}
              onChangeText={(text) => {
                setCode(text.replace(/\D/g, '').slice(0, CATCH_CODE_LENGTH));
                setError(undefined);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              accessibilityLabel={t('match.catch.codeLabel', {
                digits: CATCH_CODE_LENGTH,
              })}
              keyboardType="number-pad"
              maxLength={CATCH_CODE_LENGTH}
              autoFocus
              caretHidden
              contextMenuHidden
              returnKeyType="done"
              onSubmitEditing={() => void submit(close)}
              style={styles.input}
            />
          </View>
          {error ? (
            <AppText variant="caption" tone="danger" center>
              {error}
            </AppText>
          ) : null}
          <Button
            title={t('match.catch.submit')}
            variant="hunter"
            loading={sending}
            disabled={!complete}
            onPress={() => void submit(close)}
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // The same size as the runner's code.
  code: { alignSelf: 'center', width: '100%', maxWidth: 240 },
  input: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent' },
});
