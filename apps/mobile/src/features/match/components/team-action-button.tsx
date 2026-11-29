import { Team } from '@manhunt/types';
import { StyleSheet } from 'react-native';
import { Button, type IconName, radius } from '@/ui';

export interface TeamActionButtonProps {
  team: Team;
  title: string;
  icon: IconName;
  onPress: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
}

/** The main action of the match, floating over the map in my team's color. */
export function TeamActionButton({ team, ...props }: TeamActionButtonProps) {
  return (
    <Button
      {...props}
      variant={team === Team.HUNTER ? 'hunter' : 'runner'}
      style={styles.button}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'center',
    minWidth: '70%',
    minHeight: 56,
    borderRadius: radius.pill,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
