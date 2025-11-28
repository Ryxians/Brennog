import {
	mysqlTable,
	varchar,
	int,
	text,
	timestamp,
	boolean,
	decimal,
} from "drizzle-orm/mysql-core";

// ============================================
// Better Auth Tables
// ============================================

export const user = mysqlTable("user", {
	id: varchar("id", { length: 36 }).primaryKey(),
	name: text("name").notNull(),
	email: varchar("email", { length: 255 }).notNull().unique(),
	emailVerified: boolean("email_verified").notNull().default(false),
	image: text("image"),
	createdAt: timestamp("created_at").notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = mysqlTable("session", {
	id: varchar("id", { length: 36 }).primaryKey(),
	expiresAt: timestamp("expires_at").notNull(),
	token: varchar("token", { length: 255 }).notNull().unique(),
	createdAt: timestamp("created_at").notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
	ipAddress: text("ip_address"),
	userAgent: text("user_agent"),
	userId: varchar("user_id", { length: 36 })
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
});

export const account = mysqlTable("account", {
	id: varchar("id", { length: 36 }).primaryKey(),
	accountId: text("account_id").notNull(),
	providerId: text("provider_id").notNull(),
	userId: varchar("user_id", { length: 36 })
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	accessToken: text("access_token"),
	refreshToken: text("refresh_token"),
	idToken: text("id_token"),
	accessTokenExpiresAt: timestamp("access_token_expires_at"),
	refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
	scope: text("scope"),
	password: text("password"),
	createdAt: timestamp("created_at").notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = mysqlTable("verification", {
	id: varchar("id", { length: 36 }).primaryKey(),
	identifier: text("identifier").notNull(),
	value: text("value").notNull(),
	expiresAt: timestamp("expires_at").notNull(),
	createdAt: timestamp("created_at").notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ============================================
// App Tables
// ============================================

// Universal ingredient dictionary
export const ingredient = mysqlTable("ingredient", {
	id: int("id").primaryKey().autoincrement(),
	name: varchar("name", { length: 255 }).notNull().unique(),
	category: varchar("category", { length: 100 }), // e.g., "dairy", "produce", "meat", "pantry"
	defaultShelfLifeDays: int("default_shelf_life_days"), // null means no default expiration
	createdAt: timestamp("created_at").notNull().defaultNow(),
});

// User's pantry items
export const pantryItem = mysqlTable("pantry_item", {
	id: int("id").primaryKey().autoincrement(),
	userId: varchar("user_id", { length: 36 })
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	ingredientId: int("ingredient_id")
		.notNull()
		.references(() => ingredient.id, { onDelete: "cascade" }),
	quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
	unit: varchar("unit", { length: 50 }).notNull(), // e.g., "oz", "cups", "pieces", "lbs"
	expirationDate: timestamp("expiration_date"), // user-provided or calculated
	addedAt: timestamp("added_at").notNull().defaultNow(),
	notes: text("notes"),
});

// ============================================
// Recipe Tables
// ============================================

// Recipes created by users
export const recipe = mysqlTable("recipe", {
	id: int("id").primaryKey().autoincrement(),
	userId: varchar("user_id", { length: 36 })
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	title: varchar("title", { length: 255 }).notNull(),
	description: text("description"),
	instructions: text("instructions").notNull(),
	baseServings: int("base_servings").notNull().default(4),
	isPublic: boolean("is_public").notNull().default(true),
	createdAt: timestamp("created_at").notNull().defaultNow(),
	updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Recipe ingredients (join table)
export const recipeIngredient = mysqlTable("recipe_ingredient", {
	id: int("id").primaryKey().autoincrement(),
	recipeId: int("recipe_id")
		.notNull()
		.references(() => recipe.id, { onDelete: "cascade" }),
	ingredientId: int("ingredient_id")
		.notNull()
		.references(() => ingredient.id, { onDelete: "cascade" }),
	quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
	unit: varchar("unit", { length: 50 }).notNull(),
	note: text("note"), // e.g., "finely chopped", "room temperature"
});

// Recipe ratings by users
export const recipeRating = mysqlTable("recipe_rating", {
	id: int("id").primaryKey().autoincrement(),
	recipeId: int("recipe_id")
		.notNull()
		.references(() => recipe.id, { onDelete: "cascade" }),
	userId: varchar("user_id", { length: 36 })
		.notNull()
		.references(() => user.id, { onDelete: "cascade" }),
	rating: int("rating").notNull(), // 1-5 stars
	comment: text("comment"),
	createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ============================================
// User Preferences Tables
// ============================================

// User ingredient preferences (likes, dislikes, allergies, intolerances)
export const userIngredientPreference = mysqlTable(
	"user_ingredient_preference",
	{
		id: int("id").primaryKey().autoincrement(),
		userId: varchar("user_id", { length: 36 })
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		ingredientId: int("ingredient_id")
			.notNull()
			.references(() => ingredient.id, { onDelete: "cascade" }),
		preferenceType: varchar("preference_type", { length: 20 }).notNull(), // "like", "dislike", "allergy", "intolerance"
		note: text("note"),
		createdAt: timestamp("created_at").notNull().defaultNow(),
	},
);
