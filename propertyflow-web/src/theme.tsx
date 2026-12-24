import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type Mode = 'light' | 'dark';
const KEY = 'propertyflow-theme';

const ColorModeContext = createContext<{ mode: Mode; toggle: () => void }>({ mode: 'light', toggle: () => undefined });

export const useColorMode = () => useContext(ColorModeContext);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(() => (window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'));
  const value = useMemo(
    () => ({
      mode,
      toggle: () =>
        setMode((m) => {
          const next: Mode = m === 'light' ? 'dark' : 'light';
          window.localStorage.setItem(KEY, next);
          return next;
        }),
    }),
    [mode],
  );
  const theme = useMemo(() => createTheme({ palette: { mode, primary: { main: '#1e5eff' } } }), [mode]);
  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
