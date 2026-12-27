import React, { createContext, useState, useMemo, useContext, useEffect } from 'react';
import { createTheme, ThemeProvider, CssBaseline } from '@mui/material';

const ColorModeContext = createContext({
  mode: 'dark',
  toggleColorMode: () => {},
  setColorMode: () => {},
});

export const useColorMode = () => useContext(ColorModeContext);

export const ThemeContextProvider = ({ children }) => {
  const [mode, setMode] = useState(() => {
    const savedMode = localStorage.getItem('themeMode');
    return savedMode === 'light' || savedMode === 'dark' ? savedMode : 'light';
  });

  const setColorMode = (newMode) => {
    const next = newMode === 'light' ? 'light' : 'dark';
    localStorage.setItem('themeMode', next);
    setMode(next);
  };

  const toggleColorMode = () => {
    setMode((prevMode) => {
      const newMode = prevMode === 'light' ? 'dark' : 'light';
      localStorage.setItem('themeMode', newMode);
      return newMode;
    });
  };

  useEffect(() => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          ...(mode === 'light'
            ? {
                primary: { main: '#2455d6', light: '#3b6be0', dark: '#1d46b0', contrastText: '#fff' },
                secondary: { main: '#565d68' },
                background: { default: '#ffffff', paper: '#ffffff' },
                text: { primary: '#17191c', secondary: '#565d68', disabled: '#6f7785' },
                divider: '#dcdfe4',
                action: {
                  hover: '#eceef2',
                  selected: '#e2e9fb',
                  disabledBackground: '#f0f1f4',
                },
              }
            : {
                primary: { main: '#4c7bf4', light: '#618cf7', dark: '#3765d8', contrastText: '#ffffff' },
                secondary: { main: '#9aa1ad' },
                background: { default: '#111316', paper: '#16191e' },
                text: { primary: '#f1f3f5', secondary: '#9aa1ad', disabled: '#78808e' },
                divider: '#2a2f3a',
                action: {
                  hover: '#252a34',
                  selected: 'rgba(76, 123, 244, 0.16)',
                  disabledBackground: '#1e222a',
                },
              }),
        },
        typography: {
          fontFamily: '"IBM Plex Sans", system-ui, -apple-system, sans-serif',
          button: { textTransform: 'none', fontWeight: 500 },
          body2: { fontSize: '0.875rem' },
          caption: { fontSize: '0.75rem' },
        },
        shape: { borderRadius: 6 },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              body: {
                scrollbarWidth: 'thin',
                scrollbarColor: mode === 'dark'
                  ? 'rgba(255,255,255,0.12) transparent'
                  : 'rgba(0,0,0,0.15) transparent',
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: '7px',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
              },
            },
          },
          MuiCard: {
            styleOverrides: {
              root: {
                borderRadius: '10px',
                backgroundImage: 'none',
                boxShadow: mode === 'light'
                  ? '0 1px 3px 0 rgba(0,0,0,0.04), 0 1px 2px -1px rgba(0,0,0,0.02)'
                  : '0 1px 3px 0 rgba(0,0,0,0.4)',
                border: mode === 'light' ? '1px solid rgba(0,0,0,0.07)' : '1px solid rgba(255,255,255,0.07)',
              },
            },
          },
          MuiListItemButton: {
            styleOverrides: {
              root: {
                borderRadius: '6px',
                '&.Mui-selected': {
                  backgroundColor: mode === 'light' ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)',
                  '&:hover': {
                    backgroundColor: mode === 'light' ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.10)',
                  },
                },
              },
            },
          },
          MuiDivider: {
            styleOverrides: {
              root: {
                borderColor: mode === 'light' ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)',
              },
            },
          },
          MuiTooltip: {
            styleOverrides: {
              tooltip: {
                borderRadius: '6px',
                fontSize: '0.75rem',
                backgroundColor: mode === 'light' ? '#0f172a' : '#27272a',
              },
            },
          },
          MuiMenu: {
            styleOverrides: {
              paper: {
                borderRadius: '10px',
                border: `1px solid ${mode === 'light' ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)'}`,
                boxShadow: mode === 'light'
                  ? '0 10px 30px -8px rgba(0,0,0,0.12), 0 2px 6px -2px rgba(0,0,0,0.06)'
                  : '0 10px 38px -10px rgba(0,0,0,0.6), 0 2px 8px -4px rgba(0,0,0,0.4)',
              },
            },
          },
        },
      }),
    [mode]
  );

  return (
    <ColorModeContext.Provider value={{ toggleColorMode, setColorMode, mode }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
};
