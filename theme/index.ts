export const lightTheme = {
  mode: "light" as const,
  colors: {
    primary: "#2B4DB8", // deep royal blue from logo
    secondary: "#4D6FD4", // mid blue accent
    background: "#FFFFFF",
    surface: "#F0F3FB", // very light blue tint
    text: "#1A1A2E", // dark navy text
    textMuted: "#6B7280",
    border: "#D1D9F0", // light blue-grey border
    danger: "#E53935",
    success: "#43A047",
    card: "#FFFFFF",
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 4,
    md: 8,
    lg: 16,
    full: 999,
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 28,
  },
};

export const darkTheme: typeof lightTheme = {
  mode: "dark" as const,
  colors: {
    primary: "#4D6FD4", // lighter blue for dark bg
    secondary: "#7B95E8", // soft blue accent
    background: "#0D1117", // very dark navy
    surface: "#161B27", // dark navy surface
    text: "#E8ECF8", // light blue-white text
    textMuted: "#8B93A8",
    border: "#252D45", // dark blue-grey border
    danger: "#EF5350",
    success: "#66BB6A",
    card: "#161B27",
  },
  spacing: lightTheme.spacing,
  radius: lightTheme.radius,
  fontSize: lightTheme.fontSize,
};

export type AppTheme = typeof lightTheme;
