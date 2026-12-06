'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { DeleteDialog } from '@/components/delete-dialog';
import { ProductFormDialog } from '@/components/product-form-dialog';
import { ApiError } from '@/lib/api-client';
import { formatUtc } from '@/lib/format';
import {
  deleteProduct,
  listCategories,
  listProducts,
  listSubCategories,
  MAX_SEARCH_LENGTH,
  parseListParams,
  toUrlSearch,
  type Category,
  type ListParams,
  type Product,
  type ProductPage,
  type SubCategory,
} from '@/lib/products-api';
import { useSession } from '@/lib/session';

const NOTICES: Record<string, string> = {
  created: 'Producto creado',
  updated: 'Producto actualizado',
  deleted: 'Producto eliminado',
  gone: 'El producto ya no existe',
};

/** The answer to one request; `key` says which request it belongs to. */
type Answer =
  | { key: string; kind: 'error'; message: string }
  | { key: string; kind: 'ready'; data: ProductPage };

function isAbort(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === 'AbortError';
}

function messageOf(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudieron cargar los productos.';
}

export function ProductList() {
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const searchParams = useSearchParams();

  // The state starts from the address bar and is written back to it, so a
  // reload or a shared link shows the same page.
  const [params, setParams] = useState<ListParams>(() =>
    parseListParams(searchParams),
  );
  const [searchText, setSearchText] = useState(params.q);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [reloads, setReloads] = useState(0);
  // Identifies the request the screen is waiting for.
  const requestKey = `${reloads}|${JSON.stringify(params)}`;
  const [categories, setCategories] = useState<Category[]>([]);
  // Tagged with its category so options of a previous one are never shown.
  const [subCategories, setSubCategories] = useState<{
    categoryCode: string;
    items: SubCategory[];
  }>({ categoryCode: '', items: [] });
  // Notice left by the form or the detail («?notice=created»), read once; the
  // address-bar sync below drops it from the URL.
  const [notice, setNotice] = useState<string | null>(() => {
    const key = searchParams.get('notice');
    return key && NOTICES[key] ? NOTICES[key] : null;
  });

  useEffect(() => {
    const search = toUrlSearch(params);
    window.history.replaceState(
      null,
      '',
      search ? `/products?${search}` : '/products',
    );
  }, [params]);

  useEffect(() => {
    const controller = new AbortController();
    listCategories(controller.signal)
      .then(setCategories)
      .catch(() => undefined); // the filter just stays empty; the table has its own error
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!params.categoryCode) return;
    const controller = new AbortController();
    listSubCategories(params.categoryCode, controller.signal)
      .then((items) =>
        setSubCategories({ categoryCode: params.categoryCode, items }),
      )
      .catch(() =>
        setSubCategories({ categoryCode: params.categoryCode, items: [] }),
      );
    return () => controller.abort();
  }, [params.categoryCode]);

  useEffect(() => {
    const controller = new AbortController();
    listProducts(params, controller.signal)
      .then((data) => {
        const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
        if (
          data.items.length === 0 &&
          data.total > 0 &&
          params.page > lastPage
        ) {
          // The page no longer exists (for example after deleting its last row).
          setParams((current) => ({ ...current, page: lastPage }));
          return;
        }
        setAnswer({ key: requestKey, kind: 'ready', data });
      })
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        setAnswer({
          key: requestKey,
          kind: 'error',
          message: messageOf(error),
        });
      });
    // A newer request replaces this one: its late answer must not win.
    return () => controller.abort();
  }, [params, requestKey]);

  const [formModal, setFormModal] = useState<
    { mode: 'create' } | { mode: 'edit'; productId: string } | null
  >(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleSaved() {
    const mode = formModal?.mode;
    setFormModal(null);
    setNotice(mode === 'edit' ? NOTICES.updated : NOTICES.created);
    setReloads((n) => n + 1);
  }

  function closeDialog() {
    setPendingDelete(null);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProduct(pendingDelete.id);
      setNotice(NOTICES.deleted);
      closeDialog();
      setReloads((n) => n + 1);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        // Someone else already deleted it: say so and refresh the list.
        setNotice(NOTICES.gone);
        closeDialog();
        setReloads((n) => n + 1);
      } else {
        setDeleteError(
          error instanceof ApiError
            ? error.message
            : 'No se pudo eliminar el producto.',
        );
      }
    } finally {
      setDeleting(false);
    }
  }

  const reload = useCallback(() => setReloads((n) => n + 1), []);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setParams((current) => ({ ...current, q: searchText.trim(), page: 1 }));
  }

  function handleCategory(categoryCode: string) {
    setParams((current) => ({
      ...current,
      categoryCode,
      subCategoryCode: '',
      page: 1,
    }));
  }

  function handleSubCategory(subCategoryCode: string) {
    setParams((current) => ({ ...current, subCategoryCode, page: 1 }));
  }

  function goTo(page: number) {
    setParams((current) => ({ ...current, page }));
  }

  const current = answer?.key === requestKey ? answer : null;
  const loading = current === null;
  const data = current?.kind === 'ready' ? current.data : null;
  const visibleSubCategories =
    subCategories.categoryCode === params.categoryCode
      ? subCategories.items
      : [];
  const lastPage = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : params.page;

  return (
    <section aria-labelledby="titulo-productos">
      <div className="encabezado-pagina">
        <h2 id="titulo-productos">Productos</h2>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setFormModal({ mode: 'create' })}
          >
            Nuevo producto
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="aviso">
          {notice}
        </p>
      )}

      <form className="filtros" onSubmit={handleSearch} role="search">
        <div className="campo">
          <label htmlFor="busqueda">Buscar</label>
          <input
            id="busqueda"
            type="search"
            value={searchText}
            maxLength={MAX_SEARCH_LENGTH}
            placeholder="Descripción o código UPC"
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="categoria">Categoría</label>
          <select
            id="categoria"
            value={params.categoryCode}
            onChange={(event) => handleCategory(event.target.value)}
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.code} value={category.code}>
                {category.code}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="subcategoria">Subcategoría</label>
          <select
            id="subcategoria"
            value={params.subCategoryCode}
            disabled={!params.categoryCode}
            onChange={(event) => handleSubCategory(event.target.value)}
          >
            <option value="">Todas</option>
            {visibleSubCategories.map((sub) => (
              <option key={sub.code} value={sub.code}>
                {sub.code}
              </option>
            ))}
          </select>
        </div>
        <button type="submit">Buscar</button>
      </form>

      {loading && (
        <p role="status" className="estado">
          Cargando productos…
        </p>
      )}

      {current?.kind === 'error' && (
        <div role="alert" className="error-formulario">
          <p>{current.message}</p>
          <button type="button" onClick={reload}>
            Reintentar
          </button>
        </div>
      )}

      {data && data.items.length === 0 && (
        <p className="estado">No se encontraron productos.</p>
      )}

      {data && data.items.length > 0 && (
        <>
          <p className="estado" aria-live="polite">
            {data.total} {data.total === 1 ? 'producto' : 'productos'} · Página{' '}
            {data.page} de {lastPage}
          </p>
          <div className="tabla-contenedor">
            <table>
              <thead>
                <tr>
                  <th scope="col">Descripción</th>
                  <th scope="col">UPC</th>
                  <th scope="col">Categoría</th>
                  <th scope="col">Subcategoría</th>
                  <th scope="col">Alta</th>
                  <th scope="col">Modificación</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <Link href={`/products/${product.id}`}>
                        {product.upcDescription}
                      </Link>
                    </td>
                    <td>{product.upcCode}</td>
                    <td>{product.categoryCode}</td>
                    <td>{product.subCategoryCode}</td>
                    <td>{formatUtc(product.dateAdded)}</td>
                    <td>{formatUtc(product.updatedDate)}</td>
                    <td className="acciones">
                      <Link href={`/products/${product.id}`}>Ver</Link>
                      {isAdmin && (
                        <button
                          type="button"
                          className="enlace"
                          onClick={() =>
                            setFormModal({
                              mode: 'edit',
                              productId: String(product.id),
                            })
                          }
                        >
                          Editar
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          className="enlace-peligro"
                          onClick={() => setPendingDelete(product)}
                        >
                          Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="paginacion" aria-label="Paginación">
            <button
              type="button"
              onClick={() => goTo(1)}
              disabled={data.page <= 1}
            >
              Primera
            </button>
            <button
              type="button"
              onClick={() => goTo(data.page - 1)}
              disabled={data.page <= 1}
            >
              Anterior
            </button>
            <button
              type="button"
              onClick={() => goTo(data.page + 1)}
              disabled={data.page >= lastPage}
            >
              Siguiente
            </button>
            <button
              type="button"
              onClick={() => goTo(lastPage)}
              disabled={data.page >= lastPage}
            >
              Última
            </button>
          </nav>
        </>
      )}
      {formModal && (
        <ProductFormDialog
          productId={
            formModal.mode === 'edit' ? formModal.productId : undefined
          }
          onSaved={handleSaved}
          onClose={() => setFormModal(null)}
        />
      )}
      {pendingDelete && (
        <DeleteDialog
          productName={pendingDelete.upcDescription}
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={closeDialog}
        />
      )}
    </section>
  );
}
