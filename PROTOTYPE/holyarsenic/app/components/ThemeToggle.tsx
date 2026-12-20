"use client";

import { useEffect, useState } from "react";
import { themeColors, themeStorageKey, type Theme } from "../theme";
import { UiIcon } from "./UiIcon";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} theme`;

  function toggleTheme() {
    document.documentElement.dataset.theme = nextTheme;
    setTheme(nextTheme);
    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      // Keep the selected theme for this page when storage is unavailable.
    }
  }

  return (
    <>
      <meta name="theme-color" content={themeColors[theme]} />
      <button
        type="button"
        className="btn dashboard-button icon-button theme-toggle"
        aria-label={label}
        title={label}
        onClick={toggleTheme}
      >
        <UiIcon name={nextTheme === "light" ? "sun" : "moon"} />
      </button>
    </>
  );
}
