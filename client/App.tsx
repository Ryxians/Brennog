import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider, createRouter } from "@tanstack/react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { rootRoute } from "./components/layout.tsx"
import { homeRoute } from "./routes/home.tsx"
import { loginRoute } from "./routes/login.tsx"
import { registerRoute } from "./routes/register.tsx"
import { pantryRoute } from "./routes/pantry.tsx"
import "@/styles/globals.css"

const routeTree = rootRoute.addChildren([
    homeRoute,
    loginRoute,
    registerRoute,
    pantryRoute,
])

const router = createRouter({ routeTree })

declare module "@tanstack/react-router" {
    interface Register {
        router: typeof router
    }
}

const queryClient = new QueryClient()

const rootElement = document.getElementById("root")!
const app = (
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    </StrictMode>
)

if (import.meta.hot) {
    const root = (import.meta.hot.data.root ??= createRoot(rootElement))
    root.render(app)
} else {
    createRoot(rootElement).render(app)
}
