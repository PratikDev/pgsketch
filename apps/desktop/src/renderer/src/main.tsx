import './assets/main.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { checkForUpdate } from './chrome/update-check';
import { Toaster } from './components/ui/sonner';
import { syncTheme } from './settings/theme';

syncTheme();
// here and not in a component, so it runs once per start and not again on a remount
checkForUpdate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Toaster />
    <App />
  </StrictMode>,
);
