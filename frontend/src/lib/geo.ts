export type GeoPosition = {
  lat: number;
  lng: number;
};

export type GeoAccessFailure = "denied" | "unavailable" | "timeout";

export class GeoAccessError extends Error {
  readonly reason: GeoAccessFailure;

  constructor(reason: GeoAccessFailure, message?: string) {
    super(message ?? defaultGeoMessage(reason));
    this.name = "GeoAccessError";
    this.reason = reason;
  }
}

function defaultGeoMessage(reason: GeoAccessFailure) {
  if (reason === "denied") {
    return "Chưa có quyền vị trí";
  }
  if (reason === "timeout") {
    return "Không lấy được vị trí kịp thời";
  }
  return "Thiết bị không cung cấp được vị trí";
}

export function isGeoAccessError(error: unknown): error is GeoAccessError {
  return error instanceof GeoAccessError;
}

/** Default Saigon center when GPS denied (dev-friendly). */
export const FALLBACK_GEO: GeoPosition = {
  lat: 10.7769,
  lng: 106.7009,
};

const DEFAULT_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 8000,
  maximumAge: 60_000,
};

function reasonFromPositionError(
  error: GeolocationPositionError,
): GeoAccessFailure {
  if (error.code === error.PERMISSION_DENIED) return "denied";
  if (error.code === error.TIMEOUT) return "timeout";
  return "unavailable";
}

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
        ...DEFAULT_OPTIONS,
        ...options,
      },
    );
  });
}

/** Fail closed: never substitute a fallback coordinate. */
export function getCurrentPositionStrict(
  options?: PositionOptions,
): Promise<GeoPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new GeoAccessError("unavailable"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (error) => {
        reject(new GeoAccessError(reasonFromPositionError(error)));
      },
      {
        ...DEFAULT_OPTIONS,
        ...options,
      },
    );
  });
}
