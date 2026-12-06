# API de NestJS en dos etapas: la primera compila con todas las dependencias;
# la segunda lleva solo las de producción y el código compilado.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Sin privilegios de administrador dentro del contenedor.
USER node
# El puerto lo fija API_PORT (por defecto 3000); lo publica docker-compose.yml.
CMD ["node", "dist/main"]
