import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import {
    useQuery,
    useMutation,
    useQueryClient,
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import {rootRoute} from "./components/layout.tsx";

const routeTree = rootRoute.addChildren([
   // Routes go here
]);

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
    interface Register {
        router: typeof router;
    }
}

// Create a client
const queryClient = new QueryClient();

const rootElement = document.getElementById("root")!;
const app = (
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    </StrictMode>
);

if (import.meta.hot) {
    // With hot module reloading, `import.meta.hot.data` is persisted.
    const root = (import.meta.hot.data.root ??= createRoot(rootElement));
    root.render(app);
} else {
    // The hot module reloading API is not available in production.
    createRoot(rootElement).render(app);
}