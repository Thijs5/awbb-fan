const mount = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Prefix an app-relative path with its public mount. */
export const appPath = (path: string) => mount + path;

/** Reject paths outside the app, including sibling sites on the same origin. */
export function appRelativePath(path: string): string | null {
  if (path === mount) return "/";
  return path.startsWith(mount + "/") ? path.slice(mount.length) : null;
}

export const storageKey = (key: string) => mount ? `awbb-fan:${key}` : key;
