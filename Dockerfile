FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile
COPY apps/web apps/web
COPY scripts scripts
EXPOSE 3000
CMD ["pnpm", "--filter", "@scott/web", "exec", "next", "dev", "--hostname", "0.0.0.0"]
