import { serve } from "bun"
import index from "%/index.html"
import { Hono } from "hono"
import { showRoutes } from "hono/dev"
import { auth } from "./auth.ts"
import { db } from "./db/index.ts"
import { ingredient, pantryItem } from "./db/schema.ts"
import { eq, and, sql } from "drizzle-orm"
import { z } from "zod"

const app = new Hono()
    .basePath("/api")
    // Auth routes - Better Auth handles /api/auth/*
    .on(["POST", "GET"], "/auth/*", (c) => auth.handler(c.req.raw))
    // Ingredients dictionary routes
    .get("/ingredients", async (c) => {
        const search = c.req.query("search")
        const ingredients = await db
            .select()
            .from(ingredient)
            .where(search ? sql`${ingredient.name} LIKE ${`%${search}%`}` : undefined)
            .orderBy(ingredient.name)
        return c.json(ingredients)
    })
    .post("/ingredients", async (c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers })
        if (!session) return c.json({ error: "Unauthorized" }, 401)

        const schema = z.object({
            name: z.string().min(1),
            category: z.string().optional(),
            defaultShelfLifeDays: z.number().int().positive().optional(),
        })
        const body = schema.parse(await c.req.json())

        const result = await db.insert(ingredient).values({
            name: body.name,
            category: body.category ?? null,
            defaultShelfLifeDays: body.defaultShelfLifeDays ?? null,
        })
        return c.json({ id: result[0].insertId, ...body }, 201)
    })
    // Pantry routes
    .get("/pantry", async (c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers })
        if (!session) return c.json({ error: "Unauthorized" }, 401)

        const items = await db
            .select({
                id: pantryItem.id,
                quantity: pantryItem.quantity,
                unit: pantryItem.unit,
                expirationDate: pantryItem.expirationDate,
                addedAt: pantryItem.addedAt,
                notes: pantryItem.notes,
                ingredientId: ingredient.id,
                ingredientName: ingredient.name,
                ingredientCategory: ingredient.category,
                defaultShelfLifeDays: ingredient.defaultShelfLifeDays,
            })
            .from(pantryItem)
            .innerJoin(ingredient, eq(pantryItem.ingredientId, ingredient.id))
            .where(eq(pantryItem.userId, session.user.id))
            .orderBy(pantryItem.expirationDate)

        // Calculate freshness status for each item
        const now = new Date()
        const itemsWithFreshness = items.map((item) => {
            let effectiveExpiration = item.expirationDate
            if (!effectiveExpiration && item.defaultShelfLifeDays && item.addedAt) {
                effectiveExpiration = new Date(item.addedAt.getTime() + item.defaultShelfLifeDays * 24 * 60 * 60 * 1000)
            }

            let freshness: "fresh" | "expiring_soon" | "expired" | "unknown" = "unknown"
            if (effectiveExpiration) {
                const daysUntilExpiration = Math.ceil((effectiveExpiration.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
                if (daysUntilExpiration < 0) freshness = "expired"
                else if (daysUntilExpiration <= 3) freshness = "expiring_soon"
                else freshness = "fresh"
            }

            return {
                ...item,
                effectiveExpiration,
                freshness,
            }
        })

        return c.json(itemsWithFreshness)
    })
    .post("/pantry", async (c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers })
        if (!session) return c.json({ error: "Unauthorized" }, 401)

        const schema = z.object({
            ingredientId: z.number().int().positive(),
            quantity: z.number().positive(),
            unit: z.string().min(1),
            expirationDate: z.string().datetime().optional(),
            notes: z.string().optional(),
        })
        const body = schema.parse(await c.req.json())

        const result = await db.insert(pantryItem).values({
            userId: session.user.id,
            ingredientId: body.ingredientId,
            quantity: body.quantity.toString(),
            unit: body.unit,
            expirationDate: body.expirationDate ? new Date(body.expirationDate) : null,
            notes: body.notes ?? null,
        })
        return c.json({ id: result[0].insertId, ...body }, 201)
    })
    .patch("/pantry/:id", async (c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers })
        if (!session) return c.json({ error: "Unauthorized" }, 401)

        const id = z.coerce.number().int().positive().parse(c.req.param("id"))
        const schema = z.object({
            quantity: z.number().positive().optional(),
            unit: z.string().min(1).optional(),
            expirationDate: z.string().datetime().optional().nullable(),
            notes: z.string().optional().nullable(),
        })
        const body = schema.parse(await c.req.json())

        const updateData: Record<string, unknown> = {}
        if (body.quantity !== undefined) updateData.quantity = body.quantity.toString()
        if (body.unit !== undefined) updateData.unit = body.unit
        if (body.expirationDate !== undefined) updateData.expirationDate = body.expirationDate ? new Date(body.expirationDate) : null
        if (body.notes !== undefined) updateData.notes = body.notes

        await db
            .update(pantryItem)
            .set(updateData)
            .where(and(eq(pantryItem.id, id), eq(pantryItem.userId, session.user.id)))

        return c.json({ success: true })
    })
    .delete("/pantry/:id", async (c) => {
        const session = await auth.api.getSession({ headers: c.req.raw.headers })
        if (!session) return c.json({ error: "Unauthorized" }, 401)

        const id = z.coerce.number().int().positive().parse(c.req.param("id"))

        await db
            .delete(pantryItem)
            .where(and(eq(pantryItem.id, id), eq(pantryItem.userId, session.user.id)))

        return c.json({ success: true })
    })

export type ServerRoutes = typeof app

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
})

console.log(`Server running at ${server.url}`)

if (process.env.NODE_ENV !== "production") {
    showRoutes(app)
}
