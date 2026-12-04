# ---- build stage ----
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN mkdir -p public
# In production the frontend and API share one origin, so the API base is empty
# → calls become relative (e.g. /api/analyze), routed by the load balancer.
ENV NEXT_PUBLIC_API_BASE=""
RUN npm run build

# ---- run stage ----
FROM node:20-slim AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
EXPOSE 3000
CMD ["npm", "start"]