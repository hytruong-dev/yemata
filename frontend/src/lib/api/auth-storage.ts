const ACCESS_KEY = "yemata.accessToken";
const REFRESH_KEY = "yemata.refreshToken";

let memoryAccess: string | null = null;
let memoryRefresh: string | null = null;

function canUseStorage() {
  return typeof window !== "undefined";
}

export const authStorage = {
  getAccessToken(): string | null {
    if (memoryAccess) return memoryAccess;
    if (!canUseStorage()) return null;
    memoryAccess = localStorage.getItem(ACCESS_KEY);
    return memoryAccess;
  },

  getRefreshToken(): string | null {
    if (memoryRefresh) return memoryRefresh;
    if (!canUseStorage()) return null;
    memoryRefresh = localStorage.getItem(REFRESH_KEY);
    return memoryRefresh;
  },

  setTokens(accessToken: string, refreshToken: string) {
    memoryAccess = accessToken;
    memoryRefresh = refreshToken;
    if (!canUseStorage()) return;
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },

  clear() {
    memoryAccess = null;
    memoryRefresh = null;
    if (!canUseStorage()) return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};
