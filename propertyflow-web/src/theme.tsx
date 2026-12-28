import { CssBaseline, ThemeProvider, alpha, createTheme } from '@mui/material';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type Mode = 'light' | 'dark';
const KEY = 'propertyflow-theme';
const ColorModeContext = createContext<{ mode: Mode; toggle: () => void }>({
  mode: 'light',
  toggle: () => undefined,
});

export const useColorMode = () => useContext(ColorModeContext);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(() =>
    window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light',
  );
  const value = useMemo(
    () => ({
      mode,
      toggle: () =>
        setMode((current) => {
          const next: Mode = current === 'light' ? 'dark' : 'light';
          window.localStorage.setItem(KEY, next);
          return next;
        }),
    }),
    [mode],
  );
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === 'dark' ? '#7C9CFF' : '#315BE8',
            dark: '#2446C3',
            contrastText: '#fff',
          },
          secondary: { main: '#12A594' },
          success: { main: '#15966A' },
          warning: { main: '#D98B24' },
          error: { main: '#D84A4A' },
          background:
            mode === 'dark'
              ? { default: '#0D1220', paper: '#151C2D' }
              : { default: '#F5F7FB', paper: '#FFFFFF' },
          text:
            mode === 'dark'
              ? { primary: '#F3F6FC', secondary: '#AAB5C9' }
              : { primary: '#182033', secondary: '#667085' },
          divider: mode === 'dark' ? alpha('#CBD5E1', 0.14) : '#E6EAF0',
        },
        shape: { borderRadius: 12 },
        typography: {
          fontFamily:
            'Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          h3: { fontWeight: 750, letterSpacing: '-0.035em' },
          h4: { fontWeight: 750, letterSpacing: '-0.03em' },
          h5: { fontWeight: 720, letterSpacing: '-0.025em' },
          h6: { fontWeight: 700, letterSpacing: '-0.015em' },
          button: { fontWeight: 650, textTransform: 'none' },
          overline: { fontWeight: 750, letterSpacing: '0.12em' },
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: { body: { minHeight: '100vh' }, '#root': { minHeight: '100vh' } },
          },
          MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
              root: { borderRadius: 10, minHeight: 40 },
              contained: { boxShadow: 'none' },
            },
          },
          MuiCard: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                border: `1px solid ${mode === 'dark' ? alpha('#CBD5E1', 0.12) : '#E6EAF0'}`,
              },
            },
          },
          MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
          MuiTableHead: {
            styleOverrides: {
              root: { backgroundColor: mode === 'dark' ? alpha('#fff', 0.035) : '#F8FAFC' },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: { fontWeight: 700, color: mode === 'dark' ? '#CBD5E1' : '#475467' },
            },
          },
          MuiTextField: { defaultProps: { size: 'small' } },
          MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
          MuiChip: { styleOverrides: { root: { fontWeight: 650 } } },
        },
      }),
    [mode],
  );
  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
