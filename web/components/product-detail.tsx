'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DeleteDialog } from '@/components/delete-dialog';
import { ProductFormDialog } from '@/components/product-form-dialog';
import { ApiError } from '@/lib/api-client';
import { formatUtc } from '@/lib/format';
import { deleteProduct, getProduct, type Product } from '@/lib/products-api';
import { useSession } from '@/lib/session';

type Loaded =
  | { kind: 'ready'; product: Product }
  | { kind: 'missing' }
  | { kind: 'error'; message: string };

export function ProductDetail({ productId }: { productId: string }) {
  const { user } = useSession();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reloads, setReloads] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getProduct(productId, controller.signal)
      .then((product) => setLoaded({ kind: 'ready', product }))
      .catch((error: unknown) => {
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
        if (error instanceof ApiError && error.status === 404) {
          setLoaded({ kind: 'missing' });
        } else {
          setLoaded({
            kind: 'error',
            message:
              error instanceof ApiError
                ? error.message
                : 'No se pudo cargar el producto.',
          });
        }
      });
    return () => controller.abort();
  }, [productId, reloads]);

  function handleEdited() {
    setEditing(false);
    setNotice('Producto actualizado');
    setReloads((n) => n + 1);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProduct(productId);
      router.push('/products?notice=deleted');
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        router.push('/products?notice=gone');
        return;
      }
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : 'No se pudo eliminar el producto.',
      );
      setDeleting(false);
    }
  }

  if (loaded === null) return <p role="status">Cargando producto…</p>;

  if (loaded.kind !== 'ready') {
    return (
      <section>
        <p role="alert" className="error-formulario">
          {loaded.kind === 'missing' ? 'El producto no existe' : loaded.message}
        </p>
        <Link href="/products">Volver al listado</Link>
      </section>
    );
  }

  const { product } = loaded;
  return (
    <section aria-labelledby="titulo-detalle">
      <div className="encabezado-pagina">
        <h2 id="titulo-detalle">{product.upcDescription}</h2>
        {user?.role === 'admin' && (
          <div className="acciones-formulario">
            <button type="button" onClick={() => setEditing(true)}>
              Editar
            </button>
            <button
              type="button"
              className="peligro"
              onClick={() => setConfirming(true)}
            >
              Eliminar
            </button>
          </div>
        )}
      </div>

      {notice && (
        <p role="status" className="aviso">
          {notice}
        </p>
      )}

      <dl className="auditoria detalle">
        <dt>Código UPC</dt>
        <dd>{product.upcCode}</dd>
        <dt>Descripción</dt>
        <dd>{product.upcDescription}</dd>
        <dt>Categoría</dt>
        <dd>{product.categoryCode}</dd>
        <dt>Subcategoría</dt>
        <dd>{product.subCategoryCode}</dd>
        <dt>Fecha de alta</dt>
        <dd>{formatUtc(product.dateAdded)}</dd>
        <dt>Dado de alta por</dt>
        <dd>{product.addedBy}</dd>
        <dt>Última modificación</dt>
        <dd>{formatUtc(product.updatedDate)}</dd>
        <dt>Modificado por</dt>
        <dd>{product.modifiedBy}</dd>
      </dl>

      <p>
        <Link href="/products">Volver al listado</Link>
      </p>

      {editing && (
        <ProductFormDialog
          productId={String(product.id)}
          onSaved={handleEdited}
          onClose={() => setEditing(false)}
        />
      )}

      {confirming && (
        <DeleteDialog
          productName={product.upcDescription}
          busy={deleting}
          error={deleteError}
          onConfirm={handleDelete}
          onCancel={() => {
            setConfirming(false);
            setDeleteError(null);
          }}
        />
      )}
    </section>
  );
}
