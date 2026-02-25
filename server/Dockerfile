# Bun official image
FROM oven/bun:1

# App directory inside container
WORKDIR /app

# package.json + bun.lock copy first
COPY package.json bun.lock ./

# install deps
RUN bun install

# copy rest source
COPY . .

# expose port
EXPOSE 5000

# dev command
CMD ["bun", "run", "dev"]