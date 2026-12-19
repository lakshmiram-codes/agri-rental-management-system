import type { ReactNode } from 'react';
import { ShieldCheck, Sprout, Tractor, Users } from 'lucide-react';
import { APP_NAME } from '@/utils/constants';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Left branding panel */}
      <aside className="hidden w-full flex-col justify-between bg-agri-900 p-10 text-white lg:flex lg:w-[44%] xl:w-[40%]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-agri-700">
            <Sprout className="h-6 w-6 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">{APP_NAME}</p>
            <p className="text-xs text-agri-200">
              Agricultural Equipment Rental Management
            </p>
          </div>
        </div>

        <div className="my-12 max-w-md">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Modern equipment scheduling for farms, operators & rental owners.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-agri-100/85">
            Coordinate bookings, field jobs, maintenance alerts, work verification,
            and billing in one unified platform.
          </p>

          <ul className="mt-8 space-y-4 text-sm text-agri-100">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-agri-800 text-agri-200">
                <Tractor className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Multi-vendor marketplace with individual & group bookings.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-agri-800 text-agri-200">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Dedicated portals for Farmers, Operators, Owners & Admins.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-agri-800 text-agri-200">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Transparent job tracking, verification & credit history.</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-agri-200/70">
          AgriRent frontend is ready for backend integration.
        </p>
      </aside>

      {/* Right form panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-agri-800 text-white">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {APP_NAME}
          </span>
        </div>

        <div className="card w-full max-w-md p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
            )}
          </div>

          {children}
        </div>

        {footer && <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>}
      </main>
    </div>
  );
}

