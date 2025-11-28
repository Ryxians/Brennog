import { serve } from "bun";
import index from "%/index.html";
import { Hono } from "hono";
import { showRoutes } from "hono/dev";

const app = new Hono()
    .basePath("/api");

export type ServerRoutes = typeof app;

const server = serve({
    routes: {
        // Serve index.html for all unmatched routes.
        "/*": index,
        "/api/*": app.fetch,
    },

    development: process.env.NODE_ENV !== "production" && {
        // Enable browser hot reloading in development
        hmr: true,

        // Echo console logs from the browser to the server
        console: true,
    },
});

console.log(`🚀 Server running at ${server.url}`);

if (process.env.NODE_ENV !== "production") {
    showRoutes(app);
}