'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api-client';
import { formatUtc } from '@/lib/format';
import {
  cleanProductInput,
  MAX_DESCRIPTION_LENGTH,
  UPC_LENGTH,
  UPC_PATTERN,
  validateProduct,
  type ProductErrors,
} from '@/lib/product-validation';
import {
  createProduct,
  findProductsByUpc,
  getProduct,
  listCategories,
  listSubCategories,
  updateProduct,
  type Category,
  type Product,
  type ProductInput,
  type SubCategory,
} from '@/lib/products-api';

const EMPTY: ProductInput = {
  upcCode: '',
  upcDescription: '',
  categoryCode: '',
  subCategoryCode: '',
};

type Loaded =
  | { kind: 'ready'; product: Product }
  | { kind: 'missing' }
  | { kind: 'error'; message: string };

function isAbort(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === 'AbortError';
}

interface ProductFormProps {
  /** Present when editing; absent when creating. */
  productId?: string;
  /** Runs instead of navigating back to /products after a successful save. */
  onSuccess?: () => void;
  /** Renders Cancel as a button calling this handler instead of a link. */
  onCancel?: () => void;
  /** Keeps a host modal aware of in-flight submissions (e.g. to guard Escape). */
  onSubmittingChange?: (submitting: boolean) => void;
  /** Optional heading id so a host <dialog> can reference it via aria-labelledby. */
  titleId?: string;
}

export function ProductForm({
  productId,
  onSuccess,
  onCancel,
  onSubmittingChange,
  titleId = 'titulo-formulario',
}: ProductFormProps) {
  const router = useRouter();
  const editing = productId !== undefined;

  const [values, setValues] = useState<ProductInput>(EMPTY);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  // Tagged with its category so options of a previous one are never shown.
  const [subCategories, setSubCategories] = useState<{
    categoryCode: string;
    items: SubCategory[];
  }>({ categoryCode: '', items: [] });
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // Which UPC was checked against the catalog, and what was found.
  const [duplicate, setDuplicate] = useState<{ upc: string; found: boolean }>();

  useEffect(() => {
    onSubmittingChange?.(submitting);
  }, [onSubmittingChange, submitting]);

  useEffect(() => {
    const controller = new AbortController();
    listCategories(controller.signal)
      .then(setCategories)
      .catch((error: unknown) => {
        if (!isAbort(error))
          setFormError('No se pudieron cargar las categorías.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (productId === undefined) return;
    const controller = new AbortController();
    getProduct(productId, controller.signal)
      .then((product) => {
        setValues({
          upcCode: product.upcCode,
          upcDescription: product.upcDescription,
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        });
        setLoaded({ kind: 'ready', product });
      })
      .catch((error: unknown) => {
        if (isAbort(error)) return;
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
  }, [productId]);

  useEffect(() => {
    if (!values.categoryCode) return;
    const controller = new AbortController();
    listSubCategories(values.categoryCode, controller.signal)
      .then((items) =>
        setSubCategories({ categoryCode: values.categoryCode, items }),
      )
      .catch(() =>
        setSubCategories({ categoryCode: values.categoryCode, items: [] }),
      );
    return () => controller.abort();
  }, [values.categoryCode]);

  // Warn about a repeated UPC as soon as it is well formed, asking the API for
  // that one code instead of downloading the catalog.
  const upc = values.upcCode.trim();
  useEffect(() => {
    if (!UPC_PATTERN.test(upc)) return;
    const controller = new AbortController();
    findProductsByUpc(upc, controller.signal)
      .then((page) =>
        setDuplicate({
          upc,
          found: page.items.some((item) => String(item.id) !== productId),
        }),
      )
      .catch(() => undefined); // only a hint: saving is still checked by the API
    return () => controller.abort();
  }, [upc, productId]);

  const duplicateWarning =
    duplicate?.upc === upc && duplicate.found && UPC_PATTERN.test(upc);
  const visibleSubCategories =
    subCategories.categoryCode === values.categoryCode
      ? subCategories.items
      : [];

  function change<K extends keyof ProductInput>(field: K, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function changeCategory(categoryCode: string) {
    setValues((current) => ({ ...current, categoryCode, subCategoryCode: '' }));
    setErrors((current) => ({
      ...current,
      categoryCode: undefined,
      subCategoryCode: undefined,
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const found = validateProduct(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    const input = cleanProductInput(values);
    try {
      if (editing) await updateProduct(productId, input);
      else await createProduct(input);
      if (onSuccess) onSuccess();
      else router.push(`/products?notice=${editing ? 'updated' : 'created'}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ upcCode: 'Este código UPC ya existe.' });
      } else {
        setFormError(
          error instanceof ApiError
            ? error.message
            : 'No se pudo guardar el producto.',
        );
      }
      setSubmitting(false);
    }
  }

  if (editing && loaded === null) {
    return <p role="status">Cargando producto…</p>;
  }
  if (loaded?.kind === 'missing') {
    return (
      <section>
        <p role="alert" className="error-formulario">
          El producto no existe
        </p>
        {onCancel ? (
          <div className="acciones-formulario">
            <button type="button" className="secundario" onClick={onCancel}>
              Cerrar
            </button>
          </div>
        ) : (
          <Link href="/products">Volver al listado</Link>
        )}
      </section>
    );
  }
  if (loaded?.kind === 'error') {
    return (
      <section>
        <p role="alert" className="error-formulario">
          {loaded.message}
        </p>
        {onCancel ? (
          <div className="acciones-formulario">
            <button type="button" className="secundario" onClick={onCancel}>
              Cerrar
            </button>
          </div>
        ) : (
          <Link href="/products">Volver al listado</Link>
        )}
      </section>
    );
  }

  const product = loaded?.kind === 'ready' ? loaded.product : null;

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{editing ? 'Editar producto' : 'Nuevo producto'}</h2>

      <form className="formulario" onSubmit={handleSubmit} noValidate>
        <div className="campo">
          <label htmlFor="upcCode">Código UPC</label>
          <input
            id="upcCode"
            inputMode="numeric"
            autoComplete="off"
            maxLength={UPC_LENGTH}
            value={values.upcCode}
            onChange={(event) => change('upcCode', event.target.value)}
            aria-invalid={errors.upcCode ? true : undefined}
            aria-describedby={
              errors.upcCode
                ? 'upcCode-error'
                : duplicateWarning
                  ? 'upcCode-aviso'
                  : undefined
            }
          />
          {errors.upcCode && (
            <p id="upcCode-error" className="error-campo">
              {errors.upcCode}
            </p>
          )}
          {!errors.upcCode && duplicateWarning && (
            <p id="upcCode-aviso" role="status" className="aviso-campo">
              Este código UPC ya existe en otro producto.
            </p>
          )}
        </div>

        <div className="campo">
          <label htmlFor="upcDescription">Descripción</label>
          <textarea
            id="upcDescription"
            rows={3}
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={values.upcDescription}
            onChange={(event) => change('upcDescription', event.target.value)}
            aria-invalid={errors.upcDescription ? true : undefined}
            aria-describedby={
              errors.upcDescription ? 'upcDescription-error' : undefined
            }
          />
          <span className="ayuda">
            {values.upcDescription.length} / {MAX_DESCRIPTION_LENGTH}
          </span>
          {errors.upcDescription && (
            <p id="upcDescription-error" className="error-campo">
              {errors.upcDescription}
            </p>
          )}
        </div>

        <div className="campo">
          <label htmlFor="categoryCode">Categoría</label>
          <select
            id="categoryCode"
            value={values.categoryCode}
            onChange={(event) => changeCategory(event.target.value)}
            aria-invalid={errors.categoryCode ? true : undefined}
            aria-describedby={
              errors.categoryCode ? 'categoryCode-error' : undefined
            }
          >
            <option value="">Selecciona una categoría</option>
            {categories.map((category) => (
              <option key={category.code} value={category.code}>
                {category.code}
              </option>
            ))}
          </select>
          {errors.categoryCode && (
            <p id="categoryCode-error" className="error-campo">
              {errors.categoryCode}
            </p>
          )}
        </div>

        <div className="campo">
          <label htmlFor="subCategoryCode">Subcategoría</label>
          <select
            id="subCategoryCode"
            value={values.subCategoryCode}
            disabled={!values.categoryCode}
            onChange={(event) => change('subCategoryCode', event.target.value)}
            aria-invalid={errors.subCategoryCode ? true : undefined}
            aria-describedby={
              errors.subCategoryCode ? 'subCategoryCode-error' : undefined
            }
          >
            <option value="">Selecciona una subcategoría</option>
            {visibleSubCategories.map((sub) => (
              <option key={sub.code} value={sub.code}>
                {sub.code}
              </option>
            ))}
          </select>
          {errors.subCategoryCode && (
            <p id="subCategoryCode-error" className="error-campo">
              {errors.subCategoryCode}
            </p>
          )}
        </div>

        {product && (
          <dl className="auditoria" aria-label="Auditoría (solo lectura)">
            <dt>Fecha de alta</dt>
            <dd>{formatUtc(product.dateAdded)}</dd>
            <dt>Dado de alta por</dt>
            <dd>{product.addedBy}</dd>
            <dt>Última modificación</dt>
            <dd>{formatUtc(product.updatedDate)}</dd>
            <dt>Modificado por</dt>
            <dd>{product.modifiedBy}</dd>
          </dl>
        )}

        {formError && (
          <p role="alert" className="error-formulario">
            {formError}
          </p>
        )}

        <div className="acciones-formulario">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Guardando…' : 'Guardar'}
          </button>
          {onCancel ? (
            <button
              type="button"
              className="secundario"
              onClick={onCancel}
              disabled={submitting}
            >
              Cancelar
            </button>
          ) : (
            <Link className="boton boton-secundario" href="/products">
              Cancelar
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}
