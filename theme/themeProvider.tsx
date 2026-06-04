// theme/ThemeProvider.tsx
import React, { createContext, useContext } from "react";
import { AppTheme } from "./index";
import { useTheme } from "./useTheme";

const ThemeContext = createContext<AppTheme | null>(null);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const theme = useTheme();
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
};

export const useAppTheme = (): AppTheme => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useAppTheme must be used within ThemeProvider");
  return ctx;
};
