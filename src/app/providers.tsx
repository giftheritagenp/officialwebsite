"use client";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import type { ReactNode } from "react";
import theme from "./theme";

/**
 * Wraps the app with Material UI providers (App Router compatible).
 * - AppRouterCacheProvider: Emotion cache for SSR / no FOUC
 * - ThemeProvider: applies src/app/theme.ts
 * - CssBaseline: MUI reset (kept alongside Tailwind preflight)
 */
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
