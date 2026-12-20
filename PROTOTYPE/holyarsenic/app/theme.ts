export const themeStorageKey = "vm_interface_theme";
export const themeColors = { dark: "#121212", light: "#f5f5f5" } as const;
export type Theme = keyof typeof themeColors;

export const themeInitScript = `try {
  if (localStorage.getItem(${JSON.stringify(themeStorageKey)}) === "light") {
    document.documentElement.dataset.theme = "light";
  }
} catch {}`;
