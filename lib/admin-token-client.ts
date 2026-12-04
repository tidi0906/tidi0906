const SESSION_KEY = 'tidi_admin_token';

let memoryToken: string | null = null;

type TokenChangeListener = (hasToken: boolean) => void;
const changeListeners = new Set<TokenChangeListener>();

type TokenPrompter = (errorMsg?: string) => Promise<string | null>;
let registeredPrompter: TokenPrompter | null = null;
let pendingPromptPromise: Promise<string | null> | null = null;

function notifyChange() {
  const has = Boolean(getAdminToken());
  changeListeners.forEach((cb) => cb(has));
}

export function getAdminToken(): string | null {
  if (memoryToken) return memoryToken;
  if (typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(SESSION_KEY);
      if (stored) {
        memoryToken = stored;
        return stored;
      }
    } catch {
      // sessionStorage unavailable
    }
  }
  return null;
}

export function setAdminToken(token: string): void {
  const trimmed = token.trim();
  memoryToken = trimmed || null;
  if (typeof window !== 'undefined') {
    try {
      if (trimmed) {
        window.sessionStorage.setItem(SESSION_KEY, trimmed);
      } else {
        window.sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }
  notifyChange();
}

export function clearAdminToken(): void {
  memoryToken = null;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }
  notifyChange();
}

export function subscribeTokenState(cb: TokenChangeListener): () => void {
  changeListeners.add(cb);
  return () => {
    changeListeners.delete(cb);
  };
}

export function registerTokenPrompter(prompter: TokenPrompter): () => void {
  registeredPrompter = prompter;
  return () => {
    if (registeredPrompter === prompter) {
      registeredPrompter = null;
    }
  };
}

export async function requestAdminToken(
  errorMsg?: string
): Promise<string | null> {
  if (!registeredPrompter) return null;
  if (!pendingPromptPromise) {
    pendingPromptPromise = registeredPrompter(errorMsg).finally(() => {
      pendingPromptPromise = null;
    });
  }
  return pendingPromptPromise;
}
