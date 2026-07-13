import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App'; // Imports your ported App.tsx


// Render your FartKnight React application!
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}