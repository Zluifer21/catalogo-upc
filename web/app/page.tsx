'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** The root has no content of its own: it leads to the product list. */
export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/products');
  }, [router]);
  return (
    <main className="centrado">
      <p role="status">Cargando…</p>
    </main>
  );
}
