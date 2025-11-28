import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { rootRoute } from "./components/layout.tsx";
import { homeRoute } from "./routes/home.tsx";
import { loginRoute } from "./routes/login.tsx";
import { registerRoute } from "./routes/register.tsx";
import { pantryRoute } from "./routes/pantry.tsx";
import { recipesRoute, recipeDetailRoute } from "./routes/recipes.tsx";
import { preferencesRoute } from "./routes/preferences.tsx";
import "@/styles/globals.css";

const routeTree = rootRoute.addChildren([
	homeRoute,
	loginRoute,
	registerRoute,
	pantryRoute,
	recipesRoute,
	recipeDetailRoute,
	preferencesRoute,
]);

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

const queryClient = new QueryClient();

const rootElement = document.getElementById("root");
if (!rootElement) {
	throw new Error("Root element not found");
}

const app = (
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	</StrictMode>
);

if (import.meta.hot) {
	if (!import.meta.hot.data.root) {
		import.meta.hot.data.root = createRoot(rootElement);
	}
	import.meta.hot.data.root.render(app);
} else {
	createRoot(rootElement).render(app);
}
