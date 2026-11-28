import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { useState } from 'react';
import { errorMessage } from '@/lib/http/api-error';
import { Button, Sheet, TextField } from '@/ui';

/**
 * The hunter types the code the tagged runner shows them. A wrong code keeps
 * the sheet open to try again; the right one catches them and closes it.
 */
export function CatchCodeSheet({
  runnerName,
  onCatch,
  onClose,
}: {
  runnerName: string;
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
    <Sheet title={`Catch ${runnerName}`} onClose={onClose}>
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
