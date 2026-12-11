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
    text: 'Runners get a head start to hide anywhere inside the play area.',
  },
  {
    icon: 'radio-outline',
    color: 'ping',
    iconColor: 'onPrimary',
    title: 'Ping',
    summary: 'Hunters see runners every few min',
    text: 'Every few minutes the runners’ locations are revealed to the hunters. Everyone sees the countdown.',
  },
  {
    icon: 'hand-left-outline',
    color: 'hunter',
    iconColor: 'onPrimary',
    title: 'Catch',
    summary: 'Tag them, type their code',
    text: 'Get close to a runner and enter their code to catch them. They join the hunters.',
  },
  {
    icon: 'trophy-outline',
    color: 'warning',
    iconColor: 'background',
    title: 'Win',
    summary: 'Catch all, or survive the clock',
    text: 'Runners win if one is still free when time runs out. Hunters win by catching everyone.',
  },
];
