import { createTheme } from "@mui/material/styles";

/**
 * Central Material UI theme.
 * Edit palette / typography here — every MUI component picks it up automatically.
 */
const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data" },
  palette: {
    mode: "light",
    primary: { main: "#2563eb" },
    secondary: { main: "#7c3aed" },
    background: { default: "#ffffff", paper: "#ffffff" },
  },
  typography: {
    fontFamily: "var(--font-geist-sans), Arial, Helvetica, sans-serif",
  },
  shape: { borderRadius: 12 },
});

export default theme;
