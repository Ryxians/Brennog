import { hc } from "hono/client"
import type { ServerRoutes } from "#/index"

// Create typed Hono RPC client
// The server has basePath("/api"), so we connect to "/" and routes become /api/*
export const api = hc<ServerRoutes>("/")

// Ingredient categories for the app
export const INGREDIENT_CATEGORIES = [
    { value: "produce", label: "Produce" },
    { value: "dairy", label: "Dairy" },
    { value: "meat", label: "Meat" },
    { value: "seafood", label: "Seafood" },
    { value: "grains", label: "Grains & Bread" },
    { value: "pantry", label: "Pantry Staples" },
    { value: "canned", label: "Canned Goods" },
    { value: "frozen", label: "Frozen" },
    { value: "condiments", label: "Condiments & Sauces" },
    { value: "seasoning", label: "Seasonings & Spices" },
    { value: "baking", label: "Baking" },
    { value: "alcohol", label: "Alcohol" },
    { value: "beverages", label: "Beverages" },
    { value: "snacks", label: "Snacks" },
    { value: "other", label: "Other" },
] as const

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number]["value"]

// Helper to get category label from value
export function getCategoryLabel(value: string | null): string {
    if (!value) return "Uncategorized"
    const category = INGREDIENT_CATEGORIES.find((c) => c.value === value)
    return category?.label ?? value
}

// Category colors for visual distinction
export function getCategoryColor(value: string | null): string {
    switch (value) {
        case "produce":
            return "bg-chart-1/20 text-chart-1 border-chart-1/30"
        case "dairy":
            return "bg-primary/20 text-primary border-primary/30"
        case "meat":
            return "bg-accent/20 text-accent border-accent/30"
        case "seafood":
            return "bg-chart-1/20 text-chart-1 border-chart-1/30"
        case "grains":
            return "bg-secondary/80 text-secondary-foreground border-secondary"
        case "pantry":
            return "bg-muted text-muted-foreground border-border"
        case "canned":
            return "bg-muted text-muted-foreground border-border"
        case "frozen":
            return "bg-primary/20 text-primary border-primary/30"
        case "condiments":
            return "bg-accent/20 text-accent border-accent/30"
        case "seasoning":
            return "bg-chart-4/30 text-foreground border-chart-4/50"
        case "baking":
            return "bg-secondary/80 text-secondary-foreground border-secondary"
        case "alcohol":
            return "bg-chart-3/20 text-chart-3 border-chart-3/30"
        case "beverages":
            return "bg-chart-1/20 text-chart-1 border-chart-1/30"
        case "snacks":
            return "bg-chart-4/30 text-foreground border-chart-4/50"
        default:
            return "bg-muted text-muted-foreground border-border"
    }
}
