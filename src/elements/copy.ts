import { t } from "../store";

/** Copies a link; falls back to a prompt where the clipboard API is blocked. */
export async function copyLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    window.prompt(t("copyLink"), url);
    return false;
  }
}
