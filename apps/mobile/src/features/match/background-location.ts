// Keeps sending my position during a match while the phone is locked or the
// app is in the background. It must be imported when the app starts (the root
// layout does it): the OS may wake the app just to run this task.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import { ApiError } from '@/lib/http/api-error';
import { matchApi } from './match.api';
import {
  DEFAULT_REPORT_POLICY,
  type ReportedPosition,
  shouldReport,
} from './rules/location-reporting';
import { i18n } from '@/i18n';

const TASK_NAME = 'match-background-location';

let matchId: string | null = null;
let lastReported: ReportedPosition | null = null;

/**
 * Starts the updates for this match. It must be called with the app in the
 * foreground: Android only lets it start its foreground service (the fixed
 * notification) from there, and iOS keeps it going afterwards.
 */
export async function startBackgroundLocation(id: string): Promise<void> {
  matchId = id;
  lastReported = null;
  await Location.startLocationUpdatesAsync(TASK_NAME, {
    accuracy: Location.Accuracy.High,
    timeInterval: 5_000,
    distanceInterval: 3,
    mayShowUserSettingsDialog: false,
    activityType: Location.ActivityType.Fitness,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: i18n.t('match.background.title'),
      notificationBody: i18n.t('match.background.body'),
      killServiceOnDestroy: true,
    },
  });
}

export async function stopBackgroundLocation(): Promise<void> {
  matchId = null;
  lastReported = null;
  if (await Location.hasStartedLocationUpdatesAsync(TASK_NAME)) {
    await Location.stopLocationUpdatesAsync(TASK_NAME);
  }
}

/**
 * What the task does with each batch of readings. In the foreground it does
 * nothing: the play screen already reports over the socket.
 */
export async function reportBackgroundLocations(
  locations: Location.LocationObject[],
): Promise<void> {
  if (AppState.currentState !== 'background') return;
  // The OS relaunched the app just for this task: there is no match to report to.
  if (!matchId) {
    await stopBackgroundLocation();
    return;
  }
  const latest = locations.at(-1);
  if (!latest) return;
  const position = {
    lat: latest.coords.latitude,
    lng: latest.coords.longitude,
  };
  const now = Date.now();
  if (!shouldReport(now, position, lastReported, DEFAULT_REPORT_POLICY)) return;

  const reporting = matchId;
  lastReported = { ...position, at: now };
  try {
    await matchApi.reportLocation(reporting, {
      ...position,
      ...(latest.coords.accuracy !== null && {
        accuracy: latest.coords.accuracy,
      }),
    });
  } catch (error) {
    lastReported = null; // retry with the next reading
    // The server won't take it any more (the match ended, I was caught, the
    // session expired): stop, until the play screen starts it again.
    if (isFinal(error) && matchId === reporting) await stopBackgroundLocation();
  }
}

const isFinal = (error: unknown) =>
  error instanceof ApiError &&
  error.status >= 400 &&
  error.status < 500 &&
  error.status !== 408 &&
  error.status !== 429;

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  TASK_NAME,
  async ({ data, error }) => {
    if (error || !data) return;
    await reportBackgroundLocations(data.locations).catch(() => undefined);
  },
);
