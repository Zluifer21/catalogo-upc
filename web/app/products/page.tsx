'use client';

import { Suspense } from 'react';
import { PageShell } from '@/components/page-shell';
import { ProductList } from '@/components/product-list';

export default function ProductsPage() {
  return (
    <PageShell>
      {/* useSearchParams needs a Suspense boundary to build. */}
      <Suspense fallback={<p role="status">Cargando…</p>}>
        <ProductList />
      </Suspense>
    </PageShell>
  );
}
