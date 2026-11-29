import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { useRef, useState } from 'react';
import { Keyboard, type TextInputInstance } from 'react-native';
import { errorMessage } from '@/lib/http/api-error';
import { Button, Sheet, TextField } from '@/ui';

/**
 * The hunter types the code the tagged runner shows them; the code says who
 * it is. A wrong code keeps the sheet open and the keyboard comes back to try
 * again; the right one catches the runner and closes it.
 */
export function CatchCodeSheet({
  onCatch,
  onClose,
}: {
  onCatch: (code: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const input = useRef<TextInputInstance>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const complete = code.length === CATCH_CODE_LENGTH;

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
    <Sheet title="Catch a runner" onClose={onClose}>
      {(close) => (
        <>
          <TextField
            ref={input}
            label={`The ${CATCH_CODE_LENGTH} digits on their screen`}
            value={code}
            onChangeText={(text) => {
              const digits = text.replace(/\D/g, '');
              setCode(digits);
              setError(undefined);
              // Complete: the keyboard goes away now, so the sheet settles
              // before "Catch" is tapped and the first tap counts.
              if (digits.length === CATCH_CODE_LENGTH) Keyboard.dismiss();
            }}
            error={error}
            keyboardType="number-pad"
            maxLength={CATCH_CODE_LENGTH}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void submit(close)}
          />
          <Button
            title="Catch"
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
