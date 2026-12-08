import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { ApiError } from '@/lib/http/api-error';
import {
  reportBackgroundLocations,
  startBackgroundLocation,
} from './background-location';
import { matchApi } from './match.api';

jest.mock('./match.api', () => ({
  matchApi: { reportLocation: jest.fn(async () => ({ at: 'now' })) },
}));

const report = jest.mocked(matchApi.reportLocation);
const hasStarted = jest.mocked(Location.hasStartedLocationUpdatesAsync);

function reading(lat: number, accuracy: number | null = 5) {
  return {
    coords: { latitude: lat, longitude: 2.17, accuracy },
    timestamp: Date.now(),
  } as Location.LocationObject;
}

function setAppState(state: 'active' | 'background') {
  Object.defineProperty(AppState, 'currentState', {
    value: state,
    configurable: true,
  });
}

beforeEach(async () => {
  report.mockClear();
  setAppState('background');
  await startBackgroundLocation('m1');
});

describe('background location', () => {
  it('starts the updates with a foreground service', () => {
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledWith(
      'match-background-location',
      expect.objectContaining({
        foregroundService: expect.objectContaining({
          notificationTitle: expect.any(String),
        }),
      }),
    );
  });

  it('sends the latest reading over HTTP while in the background', async () => {
    await reportBackgroundLocations([reading(41.38), reading(41.39, null)]);
    expect(report).toHaveBeenCalledWith('m1', { lat: 41.39, lng: 2.17 });
  });

  it('does nothing in the foreground: the socket reports there', async () => {
    setAppState('active');
    await reportBackgroundLocations([reading(41.38)]);
    expect(report).not.toHaveBeenCalled();
  });

  it('does not report again right away', async () => {
    await reportBackgroundLocations([reading(41.38)]);
    await reportBackgroundLocations([reading(41.4)]);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('retries after a network error', async () => {
    report.mockRejectedValueOnce(ApiError.network());
    await reportBackgroundLocations([reading(41.38)]);
    await reportBackgroundLocations([reading(41.38)]);
    expect(report).toHaveBeenCalledTimes(2);
  });

  it('stops when the server no longer takes it', async () => {
    report.mockRejectedValueOnce(new ApiError('YOU_ARE_OUT', 'out', 409));
    hasStarted.mockResolvedValueOnce(true);
    await reportBackgroundLocations([reading(41.38)]);
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalled();

    await reportBackgroundLocations([reading(41.38)]);
    expect(report).toHaveBeenCalledTimes(1);
  });
});
