// ──────────────────────────────────────────────────────────────────────
// App.tsx — Root component with auth gate and routing
// ──────────────────────────────────────────────────────────────────────
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import Layout from './components/shared/Layout';
import Dashboard from './pages/Dashboard';
import Items from './pages/Items';
import History from './pages/History';
import LowStock from './pages/LowStock';
import Penalties from './pages/Penalties';
import AuthPage from './pages/AuthPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Boxes } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppRoutes() {
  const { user, isCheckingSession } = useAuth();

  if (isCheckingSession) {
    return (
      <div className="grid min-h-screen place-items-center bg-orange-50 text-slate-900 dark:bg-slate-950 dark:text-white">
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 animate-pulse place-items-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/20">
            <Boxes size={28} />
          </div>
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-300">Connecting to inventory database...</p>
        </div>
      </div>
    );
  }

  if (!user) return <AuthPage />;

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="items" element={<Items />} />
          <Route path="history" element={<History />} />
          <Route path="low-stock" element={<LowStock />} />
          <Route path="penalties" element={<Penalties />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
          <Toaster
            position="bottom-right"
            toastOptions={{
              className: 'text-sm rounded-2xl border border-orange-100 bg-white text-slate-900 shadow-xl shadow-orange-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
              duration: 2600,
            }}
          />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
