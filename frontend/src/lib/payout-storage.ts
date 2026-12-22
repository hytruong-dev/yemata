const VERSION = "v1";

export interface SavedPayout {
  bankId: string;
  accountNumber: string;
  accountName: string;
}

function storageKey(userId: string) {
  return `yemata.payout:${VERSION}:${userId}`;
}

export function loadSavedPayout(userId?: string | null): SavedPayout | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedPayout>;
    if (!parsed.bankId || !parsed.accountNumber || !parsed.accountName) {
      return null;
    }
    return {
      bankId: parsed.bankId,
      accountNumber: parsed.accountNumber,
      accountName: parsed.accountName,
    };
  } catch {
    return null;
  }
}

export function savePayout(userId: string, payout: SavedPayout) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(payout));
  } catch {
    // private mode / quota
  }
}
