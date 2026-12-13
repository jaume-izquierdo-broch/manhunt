import type { IconName, ThemeColors } from '@/ui';

export interface HowToPlayStep {
  /** Its texts are under `howToPlay.<id>`: title, summary (one line, for the home screen) and text (the full rule). */
  id: 'hide' | 'ping' | 'catch' | 'win';
  icon: IconName;
  /** The badge color, and the icon color on top of it. */
  color: keyof ThemeColors;
  iconColor: keyof ThemeColors;
}

/** The four steps of a match, in order. */
export const HOW_TO_PLAY: HowToPlayStep[] = [
  {
    id: 'hide',
    icon: 'eye-off-outline',
    color: 'runner',
    iconColor: 'onPrimary',
  },
  {
    id: 'ping',
    icon: 'radio-outline',
    color: 'ping',
    iconColor: 'onPrimary',
  },
  {
    id: 'catch',
    icon: 'hand-left-outline',
    color: 'hunter',
    iconColor: 'onPrimary',
  },
  {
    id: 'win',
    icon: 'trophy-outline',
    color: 'warning',
    iconColor: 'background',
  },
];
