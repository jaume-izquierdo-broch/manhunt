import { IconButton } from '@/ui';

export interface MapCameraButtonProps {
  following: boolean;
  onPress: () => void;
}

/** Following me: show the whole area. Otherwise: center on me and follow again. */
export function MapCameraButton({ following, onPress }: MapCameraButtonProps) {
  return (
    <IconButton
      icon={following ? 'scan-outline' : 'locate'}
      label={following ? 'Show the whole play area' : 'Center on me'}
      color="text"
      size={48}
      onPress={onPress}
    />
  );
}
