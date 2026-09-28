export const THEMES = [
  { id: "light", label: "라이트", swatch: "#ffffff" },
  { id: "dark", label: "다크", swatch: "#0a0a0a" },
  { id: "ocean", label: "오션", swatch: "#2563eb" },
  { id: "forest", label: "포레스트", swatch: "#15803d" },
  { id: "sunset", label: "선셋", swatch: "#ea580c" },
  { id: "lavender", label: "라벤더", swatch: "#9333ea" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "light";
export const STORAGE_KEY = "theme";

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

// Runs in <head> before first paint so the saved theme is applied without a flash.
export const themeInitScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  STORAGE_KEY
)});if(${JSON.stringify(THEMES.map((theme) => theme.id))}.indexOf(t)>-1)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
