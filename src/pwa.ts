import { appPath, storageKey } from "./paths";
import { favourites, Store } from "./store";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED = storageKey("installHintDismissed");
const standalone = matchMedia("(display-mode: standalone)");
const phone = matchMedia("(pointer: coarse)");
const device = navigator as Navigator & {
  standalone?: boolean;
  connection?: { saveData?: boolean; effectiveType?: string };
};
let nativePrompt: InstallEvent | undefined;
let dismissed = false;

export const installHint = new Store<"native" | "ios" | null>(null);
export const appUpdate = new Store(false);

function showInstallHint() {
  const ios = /iPhone|iPad|iPod/.test(device.userAgent) || (device.platform === "MacIntel" && device.maxTouchPoints > 1);
  installHint.set(
    dismissed || standalone.matches || device.standalone || !phone.matches || !device.onLine
      ? null
      : nativePrompt ? "native" : ios ? "ios" : null,
  );
}

export function dismissInstallHint() {
  dismissed = true;
  try {
    localStorage.setItem(DISMISSED, "1");
  } catch {}
  showInstallHint();
}

export async function installApp() {
  const prompt = nativePrompt;
  if (!prompt) return;
  nativePrompt = undefined;
  try {
    const { outcome } = await prompt.prompt();
    if (outcome === "dismissed") dismissInstallHint();
  } catch {
    // The browser may have withdrawn its install prompt.
  } finally {
    showInstallHint();
  }
}

export function startPwa() {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) return;

  try {
    dismissed = localStorage.getItem(DISMISSED) === "1";
  } catch {}
  window.addEventListener("beforeinstallprompt", (event) => {
    if (!phone.matches) return;
    event.preventDefault();
    nativePrompt = event as InstallEvent;
    showInstallHint();
  });
  window.addEventListener("appinstalled", dismissInstallHint);
  window.addEventListener("online", showInstallHint);
  window.addEventListener("offline", showInstallHint);
  standalone.addEventListener("change", showInstallHint);
  phone.addEventListener("change", showInstallHint);
  showInstallHint();

  const workers = navigator.serviceWorker;
  const build = document.querySelector<HTMLMetaElement>('meta[name="awbb-build"]')?.content;
  workers.addEventListener("message", (event) => {
    if (event.source === workers.controller && event.data?.type === "shell-version" && build) {
      appUpdate.set(event.data.version !== build);
    }
  });
  const checkVersion = () => workers.controller?.postMessage({ type: "shell-version" });
  workers.addEventListener("controllerchange", checkVersion);
  checkVersion();

  void workers.register(appPath("/sw.js"), { updateViaCache: "none" }).then(async (registration) => {
    if (workers.controller && navigator.onLine) void registration.update().catch(() => {});
    const connection = device.connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "") || !device.onLine) return;

    const precache = async () => {
      const worker = (await workers.ready).active;
      worker?.postMessage({ type: "precache-logos", priority: favourites.get() });
    };
    if ("requestIdleCallback" in window) requestIdleCallback(precache, { timeout: 8000 });
    else setTimeout(precache, 3000);
  }).catch(() => {
    // The app can still run when service worker registration is unavailable.
  });
}
