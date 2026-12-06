'use client';

import { useParams } from 'next/navigation';
import { PageShell } from '@/components/page-shell';
import { ProductForm } from '@/components/product-form';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <PageShell adminOnly>
      <ProductForm productId={id} />
    </PageShell>
  );
}
