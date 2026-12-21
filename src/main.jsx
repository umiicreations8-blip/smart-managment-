import React from 'react';
import { createRoot } from 'react-dom/client';
import * as XLSX from 'xlsx';
import App from './App.jsx';
import './tailwind.css';
import './legacy.css';
import './liquid.css';
import './cinematic.css';
import './iosLiquidGlass.css';

// Bundle SheetJS with the app so Excel upload never depends on a third-party CDN.
window.XLSX = XLSX;

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
