function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

/**
 * NEXT_PUBLIC_* must be read with static property access so Next.js
 * (Webpack/Turbopack) can inline them into the client bundle.
 * Dynamic `process.env[name]` is always `undefined` in the browser.
 */
export const env = {
  apiUrl:
    clean(process.env.NEXT_PUBLIC_API_URL) ?? "http://localhost:4000/api",
  wsUrl:
    clean(process.env.NEXT_PUBLIC_WS_URL) ?? "http://localhost:4000/realtime",
  appUrl: clean(process.env.NEXT_PUBLIC_APP_URL) ?? "http://localhost:3000",
  googleClientId: clean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID),
} as const;
