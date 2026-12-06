import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ACCESS_TOKEN_COOKIE } from '../auth/auth.constants';

export const DOCS_PATH = 'docs';
export const DOCS_JSON_PATH = 'docs-json';
export const COOKIE_AUTH = 'cookie';
export const BEARER_AUTH = 'bearer';

export const API_TAGS = {
  auth: 'Autenticación',
  products: 'Productos',
  categories: 'Categorías',
  health: 'Salud',
} as const;

/** Header the CSRF guard requires on every request that changes data (D-34). */
export const CSRF_HEADER = 'X-Requested-With';

/**
 * Swagger UI runs in the browser, so this function is serialized into the page:
 * it must not use anything from this module. It adds the CSRF header to the
 * requests that change data, so "Try it out" is not answered with a 403.
 */
function addCsrfHeader(req: {
  method: string;
  headers: Record<string, string>;
}) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    req.headers['X-Requested-With'] = 'swagger-ui';
  }
  return req;
}

export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Catálogo de Productos UPC')
    .setDescription(
      'API del catálogo de productos. Inicia sesión con `POST /auth/login`: la ' +
        'cookie de sesión queda guardada en el navegador y desde esta interfaz se ' +
        'puede probar el resto. Las operaciones que modifican datos requieren el ' +
        'rol `admin` y la cabecera `X-Requested-With`, que esta interfaz añade sola. ' +
        'Esta documentación solo se publica en desarrollo y pruebas.',
    )
    .setVersion('1.0')
    .addTag(API_TAGS.auth)
    .addTag(API_TAGS.products)
    .addTag(API_TAGS.categories)
    .addTag(API_TAGS.health)
    .addCookieAuth(ACCESS_TOKEN_COOKIE, { type: 'apiKey' }, COOKIE_AUTH)
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      BEARER_AUTH,
    )
    .build();
  return SwaggerModule.createDocument(app, config);
}

/**
 * helmet asks the browser to upgrade every sub-resource to https. The API is
 * served over plain http in development, so on the documentation pages the UI
 * would fail to load its own files in some browsers. Everything else keeps the
 * full policy.
 */
function relaxUpgradeRequests(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  const policy = res.getHeader('Content-Security-Policy');
  if (typeof policy === 'string') {
    res.setHeader(
      'Content-Security-Policy',
      policy.replace(/;?upgrade-insecure-requests/, ''),
    );
  }
  next();
}

/** Publishes /docs and /docs-json. The caller decides whether it may be exposed. */
export function setupDocs(app: INestApplication): void {
  app.use(`/${DOCS_PATH}`, relaxUpgradeRequests);
  SwaggerModule.setup(DOCS_PATH, app, buildOpenApiDocument(app), {
    jsonDocumentUrl: DOCS_JSON_PATH,
    customSiteTitle: 'Catálogo UPC · API',
    swaggerOptions: {
      persistAuthorization: false,
      requestInterceptor: addCsrfHeader,
    },
  });
}
