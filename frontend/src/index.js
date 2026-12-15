import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import FeedbackProvider from './components/Feedback';

const root = createRoot(document.getElementById('root'));
root.render(
  <FeedbackProvider>
    <App />
  </FeedbackProvider>
);
