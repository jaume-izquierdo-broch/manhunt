import * as Location from 'expo-location';
import {
  getCurrentPosition,
  getRecentPosition,
  watchPosition,
} from './device-location';

describe('device location', () => {
  beforeEach(() => jest.clearAllMocks());

  // If Android's "Location Accuracy" dialog is refused, expo-location never
  // delivers a position. GPS alone is enough, so the dialog is never shown.
  it('never depends on the Location Accuracy dialog', async () => {
    await watchPosition(jest.fn());
    await getCurrentPosition();

    expect(Location.watchPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mayShowUserSettingsDialog: false }),
      expect.any(Function),
    );
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mayShowUserSettingsDialog: false }),
    );
  });

  it('uses a recent reading only if it is recent and precise enough', async () => {
    const lastKnown = jest.mocked(Location.getLastKnownPositionAsync);
    expect(await getRecentPosition()).toBeNull();
    expect(lastKnown).toHaveBeenCalledWith({
      maxAge: 60_000,
      requiredAccuracy: 100,
    });

    lastKnown.mockResolvedValueOnce({
      coords: { latitude: 41.387, longitude: 2.17, accuracy: 8 },
      timestamp: 1_000,
    } as Location.LocationObject);
    expect(await getRecentPosition()).toEqual({
      lat: 41.387,
      lng: 2.17,
      accuracy: 8,
      at: 1_000,
    });
  });
});
