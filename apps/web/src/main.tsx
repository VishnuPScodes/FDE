import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { API_URL } from './lib/api-url';
import './index.css';
import { installErrorReporting } from './lib/error-reporting';
import { reloadWhenStale } from './lib/stale-app';

if (import.meta.env.PROD) installErrorReporting(API_URL);

reloadWhenStale();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
