import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ROLE_HOME_ROUTE } from '@/routes/roleConfig';

export function NotFoundPage() {
  const { user } = useAuth();
  const target = user ? ROLE_HOME_ROUTE[user.role] : '/login';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-agri-50 text-agri-700">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-agri-700">404</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="mt-6">
          <Link to={target} className="btn-primary">
            {user ? 'Return to dashboard' : 'Go to sign in'}
          </Link>
        </div>
      </section>
    </main>
  );
}
