/**
 * Browser entry point importing modular RaceAtlas V2 stylesheets and mounting App.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import './styles/tokens.css';
import './styles/base.css';
import './styles/toolbar.css';
import './styles/map.css';
import './styles/drawer.css';
import './styles/calendar.css';
import './styles/modals.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
