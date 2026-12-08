import type { IconName, ThemeColors } from '@/ui';

export interface HowToPlayStep {
  icon: IconName;
  /** The badge color, and the icon color on top of it. */
  color: keyof ThemeColors;
  iconColor: keyof ThemeColors;
  title: string;
  /** One line, for the home screen. */
  summary: string;
  /** The full rule, for the rules screen. */
  text: string;
}

/** The four steps of a match, in order. */
export const HOW_TO_PLAY: HowToPlayStep[] = [
  {
    icon: 'eye-off-outline',
    color: 'runner',
    iconColor: 'onPrimary',
    title: 'Hide',
    summary: 'Runners get a head start',
    text: 'Runners get a head start to hide inside the play area. Hunters wait without seeing the map.',
  },
  {
    icon: 'radio-outline',
    color: 'ping',
    iconColor: 'onPrimary',
    title: 'Ping',
    summary: 'Hunters see runners every few min',
    text: 'When the hunt starts and every few minutes after, the hunters see where the runners are.',
  },
  {
    icon: 'hand-left-outline',
    color: 'hunter',
    iconColor: 'onPrimary',
    title: 'Catch',
    summary: 'Tag them, type their code',
    text: 'Tag a runner and type the code their phone shows. Caught runners join the hunters.',
  },
  {
    icon: 'trophy-outline',
    color: 'warning',
    iconColor: 'background',
    title: 'Win',
    summary: 'Catch all, or survive the clock',
    text: 'Hunters win by catching everyone; runners win if time runs out.',
  },
];
