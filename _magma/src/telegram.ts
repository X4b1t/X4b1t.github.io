import { useEffect } from "react";
interface Button {
  show(): void;
  hide(): void;
  onClick(f: () => void): void;
  offClick(f: () => void): void;
  setText(s: string): void;
}
interface WebApp {
  initData: string;
  colorScheme: string;
  ready(): void;
  expand(): void;
  requestFullscreen(): void;
  isVersionAtLeast(version: string): boolean;
  setHeaderColor(s: string): void;
  setBackgroundColor(s: string): void;
  disableVerticalSwipes(): void;
  onEvent(e: string, f: () => void): void;
  BackButton: Button;
  MainButton: Button;
  HapticFeedback: { selectionChanged(): void };
}
export const live = import.meta.env.MODE === "live";
const api = (window as Window & { Telegram?: { WebApp: WebApp } }).Telegram
  ?.WebApp;
export const tg = api?.initData ? api : undefined;
if (tg) {
  const colors = () => {
    const light = tg.colorScheme === "light";
    document.documentElement.dataset.theme = light ? "light" : "dark";
    if (tg.isVersionAtLeast("6.9")) {
      tg.setHeaderColor(light ? "#f8f6fa" : "#0c0b10");
      tg.setBackgroundColor(light ? "#f8f6fa" : "#0c0b10");
    }
  };
  tg.ready();
  tg.expand();
  colors();
  tg.onEvent("themeChanged", colors);
  if (tg.isVersionAtLeast("7.7")) tg.disableVerticalSwipes();
  if (tg.isVersionAtLeast("8.0")) {
    tg.onEvent("fullscreenFailed", () => tg.expand());
    try {
      tg.requestFullscreen();
    } catch {
      tg.expand();
    }
  }
}
export function useButtons(
  back?: () => void,
  confirm?: () => void,
  skip = false,
) {
  useEffect(() => {
    if (skip || !tg || !tg.isVersionAtLeast("6.1")) return;
    const b = tg.BackButton,
      m = tg.MainButton;
    if (back) {
      b.onClick(back);
      b.show();
    } else b.hide();
    if (confirm) {
      m.setText("Подтвердить бронь");
      m.onClick(confirm);
      m.show();
    } else m.hide();
    return () => {
      if (back) {
        b.offClick(back);
        b.hide();
      }
      if (confirm) {
        m.offClick(confirm);
        m.hide();
      }
    };
  }, [back, confirm, skip]);
}
