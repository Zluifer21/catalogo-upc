'use client';

import { useParams } from 'next/navigation';
import { PageShell } from '@/components/page-shell';
import { ProductDetail } from '@/components/product-detail';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <PageShell>
      <ProductDetail productId={id} />
    </PageShell>
  );
}
