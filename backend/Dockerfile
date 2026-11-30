# Stage 1: compilazione dell'app NestJS
FROM node:24-bookworm-slim AS build

WORKDIR /app

# Copiati prima per sfruttare la cache Docker
COPY package.json package-lock.json ./

# Installa anche le devDependencies necessarie alla compilazione
RUN npm ci

COPY . .

RUN npm run build

# Rimuove le dipendenze usate solo per sviluppo e compilazione
RUN npm prune --omit=dev


# Stage 2: immagine di esecuzione
FROM node:24-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV COUNTER_FILE=/app/data/counter.txt

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Crea la cartella scrivibile del contatore
RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]