import { storageKey } from "./paths";
import { Store } from "./store";

const key = storageKey("textSize");
export const defaultTextSize = 100;
export const minTextSize = 80;
export const maxTextSize = 130;
export const textSizeStep = 10;

function readTextSize() {
  try {
    const saved = Number(localStorage.getItem(key));
    if (saved >= minTextSize && saved <= maxTextSize && saved % textSizeStep === 0) return saved;
  } catch {}
  return defaultTextSize;
}

export const textSize = new Store(readTextSize());

function applyTextSize() {
  const size = textSize.get();
  document.documentElement.style.fontSize = size === defaultTextSize ? "" : `${size}%`;
}

applyTextSize();
textSize.subscribe(applyTextSize);

export function setTextSize(size: number) {
  if (size < minTextSize || size > maxTextSize || size === textSize.get()) return;
  textSize.set(size);
  try {
    localStorage.setItem(key, String(size));
  } catch {}
}
