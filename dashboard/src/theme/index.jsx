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
    return savedMode === 'light' || savedMode === 'dark' ? savedMode : 'dark';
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
                primary: { main: '#2563eb', light: '#3b82f6', dark: '#1d4ed8', contrastText: '#fff' },
                secondary: { main: '#64748b' },
                background: { default: '#f6f7f9', paper: '#ffffff' },
                text: { primary: '#0f172a', secondary: '#475569', disabled: '#7c8799' },
                divider: 'rgba(15, 23, 42, 0.08)',
                action: {
                  hover: 'rgba(15, 23, 42, 0.04)',
                  selected: 'rgba(37, 99, 235, 0.08)',
                  disabledBackground: 'rgba(15, 23, 42, 0.04)',
                },
              }
            : {
                primary: { main: '#4f7cff', light: '#638cff', dark: '#3b66e0', contrastText: '#ffffff' },
                secondary: { main: '#9ca3b4' },
                background: { default: '#090a0f', paper: '#11131a' },
                text: { primary: '#f4f5f7', secondary: '#9ca3b4', disabled: '#687083' },
                divider: 'rgba(255, 255, 255, 0.08)',
                action: {
                  hover: 'rgba(255, 255, 255, 0.04)',
                  selected: 'rgba(79, 124, 255, 0.14)',
                  disabledBackground: 'rgba(255, 255, 255, 0.05)',
                },
              }),
        },
        typography: {
          fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
          button: { textTransform: 'none', fontWeight: 500 },
          body2: { fontSize: '0.8125rem' },
          caption: { fontSize: '0.75rem' },
        },
        shape: { borderRadius: 8 },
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
