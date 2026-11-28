import { CATCH_CODE_LENGTH, MAX_WRONG_CODES } from '@manhunt/types';
import { useRef, useState } from 'react';
import { errorMessage } from '@/lib/http/api-error';
import { AppText, Button, Sheet, TextField } from '@/ui';

/**
 * The hunter types the code the tagged runner shows them. A wrong code keeps
 * the sheet open to try again; the right one catches them and closes it.
 * Closing it any other way gives up, so the runner's phone hides the code.
 */
export function CatchCodeSheet({
  runnerName,
  onCatch,
  onCancel,
  onClose,
}: {
  runnerName: string;
  onCatch: (code: string) => Promise<unknown>;
  onCancel: () => void;
  onClose: () => void;
}) {
  const caught = useRef(false);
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
      caught.current = true;
      close();
    } catch (e) {
      setError(errorMessage(e));
      setCode('');
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet
      title={`Catch ${runnerName}`}
      onClose={() => {
        if (!caught.current) onCancel();
        onClose();
      }}
    >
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
