import { createTheme } from '@mui/material/styles'

/** Makes MUI chart text use the app font instead of Roboto. Colors come from CSS tokens. */
export const chartTheme = createTheme({
  typography: { fontFamily: 'var(--font-sans)' },
})
