FROM node:22-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npm test && npm run build && node --test scripts/check-refresh.mjs

FROM nginx:1.28-alpine AS runtime
RUN apk add --no-cache nodejs su-exec
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /srv/site/initial/public
COPY --from=build /app/dist-ssr/coverage.json /srv/site/initial/coverage.json
COPY --from=build /app/dist-ssr /app/dist-ssr
COPY scripts/generate.mjs scripts/refresh.mjs scripts/render.mjs scripts/verify-pages.mjs /app/scripts/
COPY --chmod=755 scripts/refresh.sh /docker-entrypoint.d/40-refresh.sh
RUN ln -s initial /srv/site/current && chown nginx:nginx /srv/site
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
