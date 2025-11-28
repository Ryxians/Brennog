import { useState } from "react"
import { createRoute } from "@tanstack/react-router"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { rootRoute } from "@/components/layout.tsx"
import { Button } from "@/components/ui/button"
import { TextField, Input } from "@/components/ui/textfield"
import { Label } from "@/components/ui/field"
import { useSession } from "@/lib/auth"
import { api, INGREDIENT_CATEGORIES, getCategoryLabel, getCategoryColor } from "@/lib/api"

export const pantryRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/pantry",
    component: PantryPage,
})

type PantryItem = {
    id: number
    quantity: string
    unit: string
    expirationDate: string | null
    addedAt: string
    notes: string | null
    ingredientId: number
    ingredientName: string
    ingredientCategory: string | null
    defaultShelfLifeDays: number | null
    effectiveExpiration: string | null
    freshness: "fresh" | "expiring_soon" | "expired" | "unknown"
}

type Ingredient = {
    id: number
    name: string
    category: string | null
    defaultShelfLifeDays: number | null
}

function PantryPage() {
    const { data: session, isPending: sessionLoading } = useSession()
    const queryClient = useQueryClient()
    const [showAddForm, setShowAddForm] = useState(false)

    const { data: pantryItems = [], isLoading: pantryLoading } = useQuery<PantryItem[]>({
        queryKey: ["pantry"],
        queryFn: async () => {
            const res = await api.api.pantry.$get()
            if (!res.ok) throw new Error("Failed to fetch pantry")
            return res.json()
        },
        enabled: !!session,
    })

    const { data: ingredients = [] } = useQuery<Ingredient[]>({
        queryKey: ["ingredients"],
        queryFn: async () => {
            const res = await api.api.ingredients.$get()
            if (!res.ok) throw new Error("Failed to fetch ingredients")
            return res.json()
        },
        enabled: !!session,
    })

    const deleteMutation = useMutation({
        mutationFn: async (id: number) => {
            const res = await api.api.pantry[":id"].$delete({ param: { id: id.toString() } })
            if (!res.ok) throw new Error("Failed to delete item")
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
    })

    // Redirect to login if not authenticated (after all hooks)
    if (!sessionLoading && !session) {
        window.location.href = "/login"
        return null
    }

    if (sessionLoading || pantryLoading) {
        return <div className="text-center py-8">Loading...</div>
    }

    // Use custom colors from globals.css instead of Tailwind defaults
    const getFreshnessColor = (freshness: PantryItem["freshness"]) => {
        switch (freshness) {
            case "fresh":
                return "bg-chart-1/20 border-chart-1/40 text-foreground"
            case "expiring_soon":
                return "bg-secondary border-secondary text-secondary-foreground"
            case "expired":
                return "bg-destructive/20 border-destructive/40 text-foreground"
            default:
                return "bg-muted border-border text-muted-foreground"
        }
    }

    const formatDate = (dateStr: string | null) => {
        if (!dateStr) return "No expiration"
        return new Date(dateStr).toLocaleDateString()
    }

    // Group items by category for better organization
    const groupedItems = pantryItems.reduce(
        (acc, item) => {
            const category = item.ingredientCategory ?? "other"
            if (!acc[category]) acc[category] = []
            acc[category].push(item)
            return acc
        },
        {} as Record<string, PantryItem[]>
    )

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">My Pantry</h1>
                <Button onPress={() => setShowAddForm(!showAddForm)}>
                    {showAddForm ? "Cancel" : "Add Item"}
                </Button>
            </div>

            {showAddForm && (
                <AddPantryItemForm
                    ingredients={ingredients}
                    onSuccess={() => {
                        setShowAddForm(false)
                        queryClient.invalidateQueries({ queryKey: ["pantry"] })
                        queryClient.invalidateQueries({ queryKey: ["ingredients"] })
                    }}
                />
            )}

            {pantryItems.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                    Your pantry is empty. Add some ingredients to get started!
                </div>
            ) : (
                <div className="space-y-6">
                    {Object.entries(groupedItems).map(([category, items]) => (
                        <div key={category}>
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                                <span
                                    className={`inline-block px-2 py-0.5 rounded text-xs border ${getCategoryColor(category)}`}
                                >
                                    {getCategoryLabel(category)}
                                </span>
                                <span className="text-xs font-normal">({items.length})</span>
                            </h2>
                            <div className="space-y-3">
                                {items.map((item) => (
                                    <div
                                        key={item.id}
                                        className={`p-4 border rounded-lg ${getFreshnessColor(item.freshness)}`}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h3 className="font-semibold">{item.ingredientName}</h3>
                                                </div>
                                                <p className="text-sm">
                                                    {item.quantity} {item.unit}
                                                </p>
                                                <p className="text-sm">
                                                    Expires: {formatDate(item.effectiveExpiration)}
                                                </p>
                                                {item.notes && (
                                                    <p className="text-sm mt-1 opacity-75">{item.notes}</p>
                                                )}
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                <span className="text-xs font-medium px-2 py-1 rounded bg-card/50 border border-border capitalize">
                                                    {item.freshness.replace("_", " ")}
                                                </span>
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    onPress={() => deleteMutation.mutate(item.id)}
                                                >
                                                    Remove
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

function AddPantryItemForm({
    ingredients,
    onSuccess,
}: {
    ingredients: Ingredient[]
    onSuccess: () => void
}) {
    const [ingredientId, setIngredientId] = useState("")
    const [quantity, setQuantity] = useState("")
    const [unit, setUnit] = useState("")
    const [expirationDate, setExpirationDate] = useState("")
    const [notes, setNotes] = useState("")
    const [newIngredientName, setNewIngredientName] = useState("")
    const [newIngredientCategory, setNewIngredientCategory] = useState("")
    const [showNewIngredient, setShowNewIngredient] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            let finalIngredientId = ingredientId

            // If creating a new ingredient
            if (showNewIngredient && newIngredientName) {
                const ingredientRes = await api.api.ingredients.$post({
                    json: {
                        name: newIngredientName,
                        category: newIngredientCategory || undefined,
                    },
                })
                if (!ingredientRes.ok) {
                    const data = (await ingredientRes.json()) as { error?: string }
                    throw new Error(data.error || "Failed to create ingredient")
                }
                const newIngredient = (await ingredientRes.json()) as { id: number }
                finalIngredientId = newIngredient.id.toString()
            }

            const res = await api.api.pantry.$post({
                json: {
                    ingredientId: parseInt(finalIngredientId, 10),
                    quantity: parseFloat(quantity),
                    unit,
                    expirationDate: expirationDate
                        ? new Date(expirationDate).toISOString()
                        : undefined,
                    notes: notes || undefined,
                },
            })

            if (!res.ok) {
                const data = (await res.json()) as { error?: string }
                throw new Error(data.error || "Failed to add item")
            }

            onSuccess()
        } catch (err) {
            setError(err instanceof Error ? err.message : "An error occurred")
        } finally {
            setLoading(false)
        }
    }

    // Group ingredients by category for the select dropdown
    const groupedIngredients = ingredients.reduce(
        (acc, ing) => {
            const cat = ing.category ?? "other"
            if (!acc[cat]) acc[cat] = []
            acc[cat].push(ing)
            return acc
        },
        {} as Record<string, Ingredient[]>
    )

    return (
        <form onSubmit={handleSubmit} className="mb-6 p-4 border border-border rounded-lg bg-card space-y-4">
            <h2 className="font-semibold">Add to Pantry</h2>

            {error && (
                <div className="p-3 bg-destructive/10 border border-destructive text-destructive rounded-md text-sm">
                    {error}
                </div>
            )}

            <div className="flex gap-2 items-end">
                <div className="flex-1">
                    {showNewIngredient ? (
                        <div className="space-y-4">
                            <TextField value={newIngredientName} onChange={setNewIngredientName}>
                                <Label>New Ingredient Name</Label>
                                <Input type="text" placeholder="e.g., Milk" required />
                            </TextField>
                            <div className="flex flex-col gap-2">
                                <Label>Category</Label>
                                <select
                                    value={newIngredientCategory}
                                    onChange={(e) => setNewIngredientCategory(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                                >
                                    <option value="">Select category...</option>
                                    {INGREDIENT_CATEGORIES.map((cat) => (
                                        <option key={cat.value} value={cat.value}>
                                            {cat.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            <Label>Ingredient</Label>
                            <select
                                value={ingredientId}
                                onChange={(e) => setIngredientId(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                                required
                            >
                                <option value="">Select ingredient...</option>
                                {Object.entries(groupedIngredients).map(([category, ings]) => (
                                    <optgroup key={category} label={getCategoryLabel(category)}>
                                        {ings.map((ing) => (
                                            <option key={ing.id} value={ing.id}>
                                                {ing.name}
                                            </option>
                                        ))}
                                    </optgroup>
                                ))}
                            </select>
                        </div>
                    )}
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onPress={() => setShowNewIngredient(!showNewIngredient)}
                >
                    {showNewIngredient ? "Select Existing" : "Add New"}
                </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <TextField value={quantity} onChange={setQuantity}>
                    <Label>Quantity</Label>
                    <Input type="number" step="0.01" placeholder="1" required />
                </TextField>

                <TextField value={unit} onChange={setUnit}>
                    <Label>Unit</Label>
                    <Input type="text" placeholder="cups, oz, pieces" required />
                </TextField>
            </div>

            <TextField value={expirationDate} onChange={setExpirationDate}>
                <Label>Expiration Date (optional)</Label>
                <Input type="date" />
            </TextField>

            <TextField value={notes} onChange={setNotes}>
                <Label>Notes (optional)</Label>
                <Input type="text" placeholder="e.g., Opened on Monday" />
            </TextField>

            <Button type="submit" isDisabled={loading}>
                {loading ? "Adding..." : "Add to Pantry"}
            </Button>
        </form>
    )
}
