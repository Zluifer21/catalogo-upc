'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session';

const ROLE_LABEL = { admin: 'Administrador', manager: 'Gerente' } as const;

export default function HomePage() {
  const { status, user, logout } = useSession();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status, router]);

  if (status !== 'authenticated' || !user) {
    return (
      <main className="centrado">
        <p role="status">Cargando…</p>
      </main>
    );
  }

  async function handleLogout() {
    setLeaving(true);
    await logout();
  }

  return (
    <>
      <header className="barra">
        <h1>Catálogo de productos</h1>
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
        <p>
          Sesión iniciada. El listado de productos llega con la siguiente
          historia.
        </p>
      </main>
    </>
  );
}
