'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/lib/session';

const ROLE_LABEL = { admin: 'Administrador', manager: 'Gerente' } as const;

interface PageShellProps {
  children: ReactNode;
  /** Pages only an admin should open; the API still decides (RolesGuard). */
  adminOnly?: boolean;
}

/**
 * Page guard and shared header: sends anyone without a session to the login,
 * a manager away from admin-only pages, and keeps «Cerrar sesión» everywhere.
 */
export function PageShell({ children, adminOnly = false }: PageShellProps) {
  const { status, user, logout } = useSession();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const forbidden = adminOnly && user !== null && user.role !== 'admin';

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
    else if (forbidden) router.replace('/products');
  }, [status, forbidden, router]);

  if (status !== 'authenticated' || !user || forbidden) {
    return (
      <main className="centrado">
        <p role="status">Cargando…</p>
      </main>
    );
  }

  async function handleLogout() {
    setLeaving(true);
    setLogoutError(null);
    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof ApiError
          ? `No se pudo cerrar la sesión: ${error.message}`
          : 'No se pudo cerrar la sesión.',
      );
      setLeaving(false);
    }
  }

  return (
    <>
      <header className="barra">
        <h1>
          <Link href="/products">Catálogo de productos</Link>
        </h1>
        <div className="barra-sesion">
          <span>
            {user.email} · {ROLE_LABEL[user.role]}
          </span>
          <button type="button" onClick={handleLogout} disabled={leaving}>
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="contenido">
        {logoutError && (
          <p role="alert" className="error-formulario">
            {logoutError}
          </p>
        )}
        {children}
      </main>
    </>
  );
}
