function required(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : undefined;
}

export const env = {
  apiUrl: required("NEXT_PUBLIC_API_URL", "http://localhost:4000/api"),
  wsUrl: required("NEXT_PUBLIC_WS_URL", "http://localhost:4000/realtime"),
  appUrl: required("NEXT_PUBLIC_APP_URL", "http://localhost:3000"),
  googleClientId: optional("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
} as const;
