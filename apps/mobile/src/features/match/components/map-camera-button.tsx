import { IconButton } from '@/ui';
import { useTranslation } from 'react-i18next';

export interface MapCameraButtonProps {
  following: boolean;
  onPress: () => void;
}

/** Following me: show the whole area. Otherwise: center on me and follow again. */
export function MapCameraButton({ following, onPress }: MapCameraButtonProps) {
  const { t } = useTranslation();
  return (
    <IconButton
      icon={following ? 'scan-outline' : 'locate'}
      label={following ? t('match.camera.wholeArea') : t('match.camera.me')}
      color="text"
      size={48}
      onPress={onPress}
    />
  );
}
