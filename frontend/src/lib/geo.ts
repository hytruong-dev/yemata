export type GeoPosition = {
  lat: number;
  lng: number;
};

/** Default Saigon center when GPS denied (dev-friendly). */
export const FALLBACK_GEO: GeoPosition = {
  lat: 10.7769,
  lng: 106.7009,
};

export function getCurrentPosition(
  options?: PositionOptions,
): Promise<GeoPosition> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(FALLBACK_GEO);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => resolve(FALLBACK_GEO),
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60_000,
        ...options,
      },
    );
  });
}
