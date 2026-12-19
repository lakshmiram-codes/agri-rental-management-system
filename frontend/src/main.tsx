import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDataProvider, AuthProvider, ToastProvider } from '@/context';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <ToastProvider>
      <AppDataProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppDataProvider>
    </ToastProvider>
  </StrictMode>
);
