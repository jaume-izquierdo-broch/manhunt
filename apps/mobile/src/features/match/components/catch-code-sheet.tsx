import { CATCH_CODE_LENGTH, MAX_WRONG_CODES } from '@manhunt/types';
import { useState } from 'react';
import { errorMessage } from '@/lib/http/api-error';
import { AppText, Button, Sheet, TextField } from '@/ui';

/**
 * The hunter types the code the tagged runner shows them; the code says who
 * it is. A wrong code keeps the sheet open to try again; the right one
 * catches the runner and closes it.
 */
export function CatchCodeSheet({
  onCatch,
  onClose,
}: {
  onCatch: (code: string) => Promise<unknown>;
  onClose: () => void;
}) {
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
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet title="Catch a runner" onClose={onClose}>
      {(close) => (
        <>
          <TextField
            label={`The ${CATCH_CODE_LENGTH} digits on their screen`}
            value={code}
            onChangeText={(text) => {
              setCode(text.replace(/\D/g, ''));
              setError(undefined);
            }}
            error={error}
            keyboardType="number-pad"
            maxLength={CATCH_CODE_LENGTH}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void submit(close)}
          />
          <AppText variant="caption" tone="muted">
            {`Careful: after ${MAX_WRONG_CODES} wrong codes in the match, you're out.`}
          </AppText>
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
