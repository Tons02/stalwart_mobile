// theme/useTheme.ts
import { useAppSelector } from "../redux/slices/store"; // ← fix this path
import { darkTheme, lightTheme } from "./index";

export const useTheme = () => {
  const mode = useAppSelector((s) => s.theme.mode);
  return mode === "dark" ? darkTheme : lightTheme;
};
