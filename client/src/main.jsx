import '@fontsource-variable/sofia-sans/wght.css';
import '@fontsource-variable/sofia-sans-extra-condensed/wght.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { Header, LoginDialog, Notice } from './components/ui.jsx';
import { AuthProvider } from './context/auth.jsx';
import { AdminPage } from './pages/Admin.jsx';
import { HomePage } from './pages/Home.jsx';
import { MatchPage } from './pages/Match.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Header />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/match/:id" element={<MatchPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<main><Notice title="Nothing at this address" action={<Link className="button primary" to="/">Go to the home page</Link>} /></main>} />
        </Routes>
        <LoginDialog />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
