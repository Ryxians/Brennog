import { serve } from "bun";
import index from "%/index.html";
import { Hono } from "hono";
import { showRoutes } from "hono/dev";
import { auth } from "./auth.ts";
import { db } from "./db/index.ts";
import {
	ingredient,
	pantryItem,
	recipe,
	recipeIngredient,
	recipeRating,
	userIngredientPreference,
	user,
} from "./db/schema.ts";
import { eq, and, sql, or, avg, count, desc } from "drizzle-orm";
import { z } from "zod";

const app = new Hono()
	.basePath("/api")
	// Auth routes - Better Auth handles /api/auth/*
	.on(["POST", "GET"], "/auth/*", (c) => auth.handler(c.req.raw))
	// Ingredients dictionary routes
	.get("/ingredients", async (c) => {
		const search = c.req.query("search");
		const ingredients = await db
			.select()
			.from(ingredient)
			.where(search ? sql`${ingredient.name} LIKE ${`%${search}%`}` : undefined)
			.orderBy(ingredient.name);
		return c.json(ingredients);
	})
	.post("/ingredients", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const schema = z.object({
			name: z.string().min(1),
			category: z.string().optional(),
			defaultShelfLifeDays: z.number().int().positive().optional(),
		});
		const body = schema.parse(await c.req.json());

		const result = await db.insert(ingredient).values({
			name: body.name,
			category: body.category ?? null,
			defaultShelfLifeDays: body.defaultShelfLifeDays ?? null,
		});
		return c.json({ id: result[0].insertId, ...body }, 201);
	})
	// Pantry routes
	.get("/pantry", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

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
			.orderBy(pantryItem.expirationDate);

		// Calculate freshness status for each item
		const now = new Date();
		const itemsWithFreshness = items.map((item) => {
			let effectiveExpiration = item.expirationDate;
			if (!effectiveExpiration && item.defaultShelfLifeDays && item.addedAt) {
				effectiveExpiration = new Date(
					item.addedAt.getTime() +
						item.defaultShelfLifeDays * 24 * 60 * 60 * 1000,
				);
			}

			let freshness: "fresh" | "expiring_soon" | "expired" | "unknown" =
				"unknown";
			if (effectiveExpiration) {
				const daysUntilExpiration = Math.ceil(
					(effectiveExpiration.getTime() - now.getTime()) /
						(24 * 60 * 60 * 1000),
				);
				if (daysUntilExpiration < 0) freshness = "expired";
				else if (daysUntilExpiration <= 3) freshness = "expiring_soon";
				else freshness = "fresh";
			}

			return {
				...item,
				effectiveExpiration,
				freshness,
			};
		});

		return c.json(itemsWithFreshness);
	})
	.post("/pantry", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const schema = z.object({
			ingredientId: z.number().int().positive(),
			quantity: z.number().positive(),
			unit: z.string().min(1),
			expirationDate: z.string().datetime().optional(),
			notes: z.string().optional(),
		});
		const body = schema.parse(await c.req.json());

		const result = await db.insert(pantryItem).values({
			userId: session.user.id,
			ingredientId: body.ingredientId,
			quantity: body.quantity.toString(),
			unit: body.unit,
			expirationDate: body.expirationDate
				? new Date(body.expirationDate)
				: null,
			notes: body.notes ?? null,
		});
		return c.json({ id: result[0].insertId, ...body }, 201);
	})
	.patch("/pantry/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const id = z.coerce.number().int().positive().parse(c.req.param("id"));
		const schema = z.object({
			quantity: z.number().positive().optional(),
			unit: z.string().min(1).optional(),
			expirationDate: z.string().datetime().optional().nullable(),
			notes: z.string().optional().nullable(),
		});
		const body = schema.parse(await c.req.json());

		const updateData: Record<string, unknown> = {};
		if (body.quantity !== undefined)
			updateData.quantity = body.quantity.toString();
		if (body.unit !== undefined) updateData.unit = body.unit;
		if (body.expirationDate !== undefined)
			updateData.expirationDate = body.expirationDate
				? new Date(body.expirationDate)
				: null;
		if (body.notes !== undefined) updateData.notes = body.notes;

		await db
			.update(pantryItem)
			.set(updateData)
			.where(
				and(eq(pantryItem.id, id), eq(pantryItem.userId, session.user.id)),
			);

		return c.json({ success: true });
	})
	.delete("/pantry/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const id = z.coerce.number().int().positive().parse(c.req.param("id"));

		await db
			.delete(pantryItem)
			.where(
				and(eq(pantryItem.id, id), eq(pantryItem.userId, session.user.id)),
			);

		return c.json({ success: true });
	})
	// ============================================
	// Ingredient Edit Endpoint
	// ============================================
	.patch("/ingredients/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const id = z.coerce.number().int().positive().parse(c.req.param("id"));
		const schema = z.object({
			name: z.string().min(1).optional(),
			category: z.string().optional().nullable(),
			defaultShelfLifeDays: z.number().int().positive().optional().nullable(),
		});
		const body = schema.parse(await c.req.json());

		const updateData: Record<string, unknown> = {};
		if (body.name !== undefined) updateData.name = body.name;
		if (body.category !== undefined) updateData.category = body.category;
		if (body.defaultShelfLifeDays !== undefined)
			updateData.defaultShelfLifeDays = body.defaultShelfLifeDays;

		await db.update(ingredient).set(updateData).where(eq(ingredient.id, id));

		return c.json({ success: true });
	})
	// ============================================
	// Recipe Routes
	// ============================================
	.get("/recipes", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		const search = c.req.query("search");
		const mineOnly = c.req.query("mineOnly") === "true";

		// Build where clause
		let whereClause;
		if (session && mineOnly) {
			whereClause = eq(recipe.userId, session.user.id);
		} else if (session) {
			// Show public recipes OR user's own recipes
			whereClause = or(
				eq(recipe.isPublic, true),
				eq(recipe.userId, session.user.id),
			);
		} else {
			// Not logged in - only public recipes
			whereClause = eq(recipe.isPublic, true);
		}

		if (search) {
			whereClause = and(
				whereClause,
				sql`${recipe.title} LIKE ${`%${search}%`}`,
			);
		}

		const recipes = await db
			.select({
				id: recipe.id,
				title: recipe.title,
				description: recipe.description,
				baseServings: recipe.baseServings,
				isPublic: recipe.isPublic,
				createdAt: recipe.createdAt,
				userId: recipe.userId,
				authorName: user.name,
			})
			.from(recipe)
			.innerJoin(user, eq(recipe.userId, user.id))
			.where(whereClause)
			.orderBy(desc(recipe.createdAt));

		// Get ratings for each recipe
		const recipeIds = recipes.map((r) => r.id);
		const ratings =
			recipeIds.length > 0
				? await db
						.select({
							recipeId: recipeRating.recipeId,
							avgRating: avg(recipeRating.rating),
							ratingCount: count(recipeRating.id),
						})
						.from(recipeRating)
						.where(
							sql`${recipeRating.recipeId} IN (${sql.join(
								recipeIds.map((id) => sql`${id}`),
								sql`, `,
							)})`,
						)
						.groupBy(recipeRating.recipeId)
				: [];

		const ratingsMap = new Map(
			ratings.map((r) => [
				r.recipeId,
				{ avgRating: r.avgRating, ratingCount: r.ratingCount },
			]),
		);

		const recipesWithRatings = recipes.map((r) => ({
			...r,
			averageRating: ratingsMap.get(r.id)?.avgRating ?? null,
			ratingCount: Number(ratingsMap.get(r.id)?.ratingCount ?? 0),
			isOwner: session?.user.id === r.userId,
		}));

		return c.json(recipesWithRatings);
	})
	.get("/recipes/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		const id = z.coerce.number().int().positive().parse(c.req.param("id"));

		const [recipeData] = await db
			.select({
				id: recipe.id,
				title: recipe.title,
				description: recipe.description,
				instructions: recipe.instructions,
				baseServings: recipe.baseServings,
				isPublic: recipe.isPublic,
				createdAt: recipe.createdAt,
				updatedAt: recipe.updatedAt,
				userId: recipe.userId,
				authorName: user.name,
			})
			.from(recipe)
			.innerJoin(user, eq(recipe.userId, user.id))
			.where(eq(recipe.id, id));

		if (!recipeData) {
			return c.json({ error: "Recipe not found" }, 404);
		}

		// Check access
		if (!recipeData.isPublic && session?.user.id !== recipeData.userId) {
			return c.json({ error: "Recipe not found" }, 404);
		}

		// Get ingredients
		const ingredients = await db
			.select({
				id: recipeIngredient.id,
				ingredientId: recipeIngredient.ingredientId,
				ingredientName: ingredient.name,
				ingredientCategory: ingredient.category,
				quantity: recipeIngredient.quantity,
				unit: recipeIngredient.unit,
				note: recipeIngredient.note,
			})
			.from(recipeIngredient)
			.innerJoin(ingredient, eq(recipeIngredient.ingredientId, ingredient.id))
			.where(eq(recipeIngredient.recipeId, id));

		// Get ratings summary
		const [ratingsSummary] = await db
			.select({
				avgRating: avg(recipeRating.rating),
				ratingCount: count(recipeRating.id),
			})
			.from(recipeRating)
			.where(eq(recipeRating.recipeId, id));

		// Get user's own rating if logged in
		let userRating = null;
		if (session) {
			const [rating] = await db
				.select()
				.from(recipeRating)
				.where(
					and(
						eq(recipeRating.recipeId, id),
						eq(recipeRating.userId, session.user.id),
					),
				);
			userRating = rating ?? null;
		}

		return c.json({
			...recipeData,
			ingredients,
			averageRating: ratingsSummary?.avgRating ?? null,
			ratingCount: Number(ratingsSummary?.ratingCount ?? 0),
			userRating,
			isOwner: session?.user.id === recipeData.userId,
		});
	})
	.post("/recipes", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const schema = z.object({
			title: z.string().min(1),
			description: z.string().optional(),
			instructions: z.string().min(1),
			baseServings: z.number().int().positive().default(4),
			isPublic: z.boolean().default(true),
			ingredients: z.array(
				z.object({
					ingredientId: z.number().int().positive(),
					quantity: z.number().positive(),
					unit: z.string().min(1),
					note: z.string().optional(),
				}),
			),
		});
		const body = schema.parse(await c.req.json());

		// Insert recipe
		const result = await db.insert(recipe).values({
			userId: session.user.id,
			title: body.title,
			description: body.description ?? null,
			instructions: body.instructions,
			baseServings: body.baseServings,
			isPublic: body.isPublic,
		});

		const recipeId = result[0].insertId;

		// Insert recipe ingredients
		if (body.ingredients.length > 0) {
			await db.insert(recipeIngredient).values(
				body.ingredients.map((ing) => ({
					recipeId,
					ingredientId: ing.ingredientId,
					quantity: ing.quantity.toString(),
					unit: ing.unit,
					note: ing.note ?? null,
				})),
			);
		}

		return c.json({ id: recipeId, ...body }, 201);
	})
	.patch("/recipes/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const id = z.coerce.number().int().positive().parse(c.req.param("id"));

		// Check ownership
		const [existing] = await db.select().from(recipe).where(eq(recipe.id, id));
		if (!existing) return c.json({ error: "Recipe not found" }, 404);
		if (existing.userId !== session.user.id)
			return c.json({ error: "Forbidden" }, 403);

		const schema = z.object({
			title: z.string().min(1).optional(),
			description: z.string().optional().nullable(),
			instructions: z.string().min(1).optional(),
			baseServings: z.number().int().positive().optional(),
			isPublic: z.boolean().optional(),
			ingredients: z
				.array(
					z.object({
						ingredientId: z.number().int().positive(),
						quantity: z.number().positive(),
						unit: z.string().min(1),
						note: z.string().optional(),
					}),
				)
				.optional(),
		});
		const body = schema.parse(await c.req.json());

		// Update recipe fields
		const updateData: Record<string, unknown> = { updatedAt: new Date() };
		if (body.title !== undefined) updateData.title = body.title;
		if (body.description !== undefined)
			updateData.description = body.description;
		if (body.instructions !== undefined)
			updateData.instructions = body.instructions;
		if (body.baseServings !== undefined)
			updateData.baseServings = body.baseServings;
		if (body.isPublic !== undefined) updateData.isPublic = body.isPublic;

		await db.update(recipe).set(updateData).where(eq(recipe.id, id));

		// Update ingredients if provided (replace all)
		if (body.ingredients !== undefined) {
			await db
				.delete(recipeIngredient)
				.where(eq(recipeIngredient.recipeId, id));
			if (body.ingredients.length > 0) {
				await db.insert(recipeIngredient).values(
					body.ingredients.map((ing) => ({
						recipeId: id,
						ingredientId: ing.ingredientId,
						quantity: ing.quantity.toString(),
						unit: ing.unit,
						note: ing.note ?? null,
					})),
				);
			}
		}

		return c.json({ success: true });
	})
	.delete("/recipes/:id", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const id = z.coerce.number().int().positive().parse(c.req.param("id"));

		// Check ownership
		const [existing] = await db.select().from(recipe).where(eq(recipe.id, id));
		if (!existing) return c.json({ error: "Recipe not found" }, 404);
		if (existing.userId !== session.user.id)
			return c.json({ error: "Forbidden" }, 403);

		await db.delete(recipe).where(eq(recipe.id, id));

		return c.json({ success: true });
	})
	// ============================================
	// Recipe Rating Routes
	// ============================================
	.put("/recipes/:id/rating", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const recipeId = z.coerce
			.number()
			.int()
			.positive()
			.parse(c.req.param("id"));
		const schema = z.object({
			rating: z.number().int().min(1).max(5),
			comment: z.string().optional(),
		});
		const body = schema.parse(await c.req.json());

		// Check if recipe exists
		const [recipeExists] = await db
			.select()
			.from(recipe)
			.where(eq(recipe.id, recipeId));
		if (!recipeExists) return c.json({ error: "Recipe not found" }, 404);

		// Check if user already rated
		const [existingRating] = await db
			.select()
			.from(recipeRating)
			.where(
				and(
					eq(recipeRating.recipeId, recipeId),
					eq(recipeRating.userId, session.user.id),
				),
			);

		if (existingRating) {
			// Update existing rating
			await db
				.update(recipeRating)
				.set({ rating: body.rating, comment: body.comment ?? null })
				.where(eq(recipeRating.id, existingRating.id));
		} else {
			// Create new rating
			await db.insert(recipeRating).values({
				recipeId,
				userId: session.user.id,
				rating: body.rating,
				comment: body.comment ?? null,
			});
		}

		// Return updated rating info
		const [ratingsSummary] = await db
			.select({
				avgRating: avg(recipeRating.rating),
				ratingCount: count(recipeRating.id),
			})
			.from(recipeRating)
			.where(eq(recipeRating.recipeId, recipeId));

		return c.json({
			userRating: body.rating,
			averageRating: ratingsSummary?.avgRating ?? null,
			ratingCount: Number(ratingsSummary?.ratingCount ?? 0),
		});
	})
	.delete("/recipes/:id/rating", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const recipeId = z.coerce
			.number()
			.int()
			.positive()
			.parse(c.req.param("id"));

		await db
			.delete(recipeRating)
			.where(
				and(
					eq(recipeRating.recipeId, recipeId),
					eq(recipeRating.userId, session.user.id),
				),
			);

		return c.json({ success: true });
	})
	// ============================================
	// User Preferences Routes
	// ============================================
	.get("/user/preferences", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const preferences = await db
			.select({
				id: userIngredientPreference.id,
				ingredientId: userIngredientPreference.ingredientId,
				ingredientName: ingredient.name,
				ingredientCategory: ingredient.category,
				preferenceType: userIngredientPreference.preferenceType,
				note: userIngredientPreference.note,
				createdAt: userIngredientPreference.createdAt,
			})
			.from(userIngredientPreference)
			.innerJoin(
				ingredient,
				eq(userIngredientPreference.ingredientId, ingredient.id),
			)
			.where(eq(userIngredientPreference.userId, session.user.id))
			.orderBy(userIngredientPreference.preferenceType, ingredient.name);

		return c.json(preferences);
	})
	.put("/user/preferences", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const schema = z.object({
			ingredientId: z.number().int().positive(),
			preferenceType: z.enum(["like", "dislike", "allergy", "intolerance"]),
			note: z.string().optional(),
		});
		const body = schema.parse(await c.req.json());

		// Check if preference already exists for this ingredient
		const [existing] = await db
			.select()
			.from(userIngredientPreference)
			.where(
				and(
					eq(userIngredientPreference.userId, session.user.id),
					eq(userIngredientPreference.ingredientId, body.ingredientId),
				),
			);

		if (existing) {
			// Update existing preference
			await db
				.update(userIngredientPreference)
				.set({ preferenceType: body.preferenceType, note: body.note ?? null })
				.where(eq(userIngredientPreference.id, existing.id));
		} else {
			// Create new preference
			await db.insert(userIngredientPreference).values({
				userId: session.user.id,
				ingredientId: body.ingredientId,
				preferenceType: body.preferenceType,
				note: body.note ?? null,
			});
		}

		return c.json({ success: true });
	})
	.delete("/user/preferences/:ingredientId", async (c) => {
		const session = await auth.api.getSession({ headers: c.req.raw.headers });
		if (!session) return c.json({ error: "Unauthorized" }, 401);

		const ingredientId = z.coerce
			.number()
			.int()
			.positive()
			.parse(c.req.param("ingredientId"));

		await db
			.delete(userIngredientPreference)
			.where(
				and(
					eq(userIngredientPreference.userId, session.user.id),
					eq(userIngredientPreference.ingredientId, ingredientId),
				),
			);

		return c.json({ success: true });
	});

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

console.log(`Server running at ${server.url}`);

if (process.env.NODE_ENV !== "production") {
	showRoutes(app);
}
