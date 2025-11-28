import { useState } from "react";
import { createRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { rootRoute } from "@/components/layout.tsx";
import { Button } from "@/components/ui/button";
import { TextField, Input } from "@/components/ui/textfield";
import { Label } from "@/components/ui/field";
import { useSession } from "@/lib/auth";
import {
	api,
	INGREDIENT_CATEGORIES,
	getCategoryLabel,
	getCategoryColor,
} from "@/lib/api";

// Types
type RecipeIngredient = {
	id: number;
	ingredientId: number;
	ingredientName: string;
	ingredientCategory: string | null;
	quantity: string;
	unit: string;
	note: string | null;
};

type RecipeDetail = {
	id: number;
	title: string;
	description: string | null;
	instructions: string;
	baseServings: number;
	isPublic: boolean;
	createdAt: string;
	updatedAt: string;
	userId: string;
	authorName: string;
	ingredients: RecipeIngredient[];
	averageRating: string | null;
	ratingCount: number;
	userRating: { id: number; rating: number; comment: string | null } | null;
	isOwner: boolean;
};

type Ingredient = {
	id: number;
	name: string;
	category: string | null;
	defaultShelfLifeDays: number | null;
};

// Recipes List Page
function RecipesPage() {
	const { data: session, isPending: sessionLoading } = useSession();
	const queryClient = useQueryClient();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [showMineOnly, setShowMineOnly] = useState(false);

	const { data: recipes = [], isLoading: recipesLoading } = useQuery({
		queryKey: ["recipes", searchQuery, showMineOnly],
		queryFn: async () => {
			const res = await api.api.recipes.$get({
				query: {
					search: searchQuery || undefined,
					mineOnly: showMineOnly ? "true" : undefined,
				},
			});
			if (!res.ok) throw new Error("Failed to fetch recipes");
			return res.json();
		},
	});

	const deleteMutation = useMutation({
		mutationFn: async (id: number) => {
			const res = await api.api.recipes[":id"].$delete({
				param: { id: id.toString() },
			});
			if (!res.ok) throw new Error("Failed to delete recipe");
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recipes"] }),
	});

	if (sessionLoading || recipesLoading) {
		return <div className="text-center py-8">Loading...</div>;
	}

	const formatRating = (rating: string | null) => {
		if (!rating) return "No ratings";
		const num = parseFloat(rating);
		return `${num.toFixed(1)} / 5`;
	};

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<h1 className="text-2xl font-bold">Recipes</h1>
				{session && (
					<Button onPress={() => setShowCreateForm(!showCreateForm)}>
						{showCreateForm ? "Cancel" : "Create Recipe"}
					</Button>
				)}
			</div>

			<div className="flex flex-col sm:flex-row gap-4 mb-6">
				<div className="flex-1">
					<TextField value={searchQuery} onChange={setSearchQuery}>
						<Input type="text" placeholder="Search recipes..." />
					</TextField>
				</div>
				{session && (
					<label className="flex items-center gap-2 cursor-pointer">
						<input
							type="checkbox"
							checked={showMineOnly}
							onChange={(e) => setShowMineOnly(e.target.checked)}
							className="rounded border-border"
						/>
						<span className="text-sm">My recipes only</span>
					</label>
				)}
			</div>

			{showCreateForm && (
				<RecipeForm
					onSuccess={() => {
						setShowCreateForm(false);
						queryClient.invalidateQueries({ queryKey: ["recipes"] });
					}}
					onCancel={() => setShowCreateForm(false)}
				/>
			)}

			{recipes.length === 0 ? (
				<div className="text-center py-12 text-muted-foreground">
					No recipes found.{" "}
					{session ? "Create your first recipe!" : "Login to create recipes."}
				</div>
			) : (
				<div className="grid gap-4 md:grid-cols-2">
					{recipes.map(
						(recipe: {
							id: number;
							title: string;
							description: string | null;
							baseServings: number;
							isPublic: boolean;
							authorName: string;
							averageRating: string | null;
							ratingCount: number;
							isOwner: boolean;
						}) => (
							<div
								key={recipe.id}
								className="p-4 border border-border rounded-lg bg-card hover:bg-muted/50 transition-colors"
							>
								<div className="flex justify-between items-start mb-2">
									<a
										href={`/recipes/${recipe.id}`}
										className="text-lg font-semibold hover:text-primary transition-colors"
									>
										{recipe.title}
									</a>
									<div className="flex items-center gap-1 text-sm text-muted-foreground">
										<span>{formatRating(recipe.averageRating)}</span>
										<span>({recipe.ratingCount})</span>
									</div>
								</div>
								{recipe.description && (
									<p className="text-sm text-muted-foreground mb-2 line-clamp-2">
										{recipe.description}
									</p>
								)}
								<div className="flex justify-between items-center text-sm">
									<span className="text-muted-foreground">
										by {recipe.authorName} | {recipe.baseServings} servings
									</span>
									<div className="flex gap-2">
										{!recipe.isPublic && (
											<span className="px-2 py-0.5 rounded text-xs bg-secondary text-secondary-foreground">
												Private
											</span>
										)}
										{recipe.isOwner && (
											<Button
												variant="destructive"
												size="sm"
												onPress={() => {
													if (confirm("Delete this recipe?")) {
														deleteMutation.mutate(recipe.id);
													}
												}}
											>
												Delete
											</Button>
										)}
									</div>
								</div>
							</div>
						),
					)}
				</div>
			)}
		</div>
	);
}

// Recipe Detail Page
function RecipeDetailPage() {
	const { recipeId } = recipeDetailRoute.useParams();
	const { data: session } = useSession();
	const queryClient = useQueryClient();
	const [isEditing, setIsEditing] = useState(false);
	const [scaleFactor, setScaleFactor] = useState(1);
	const [scaleMode, setScaleMode] = useState<"servings" | "ingredient">(
		"servings",
	);
	const [targetServings, setTargetServings] = useState("");
	const [targetIngredientId, setTargetIngredientId] = useState<number | null>(
		null,
	);
	const [targetQuantity, setTargetQuantity] = useState("");

	const { data: recipe, isLoading } = useQuery<RecipeDetail>({
		queryKey: ["recipe", recipeId],
		queryFn: async () => {
			const res = await api.api.recipes[":id"].$get({
				param: { id: recipeId },
			});
			if (!res.ok) throw new Error("Failed to fetch recipe");
			return res.json() as Promise<RecipeDetail>;
		},
	});

	const { data: preferences = [] } = useQuery({
		queryKey: ["userPreferences"],
		queryFn: async () => {
			const res = await api.api.user.preferences.$get();
			if (!res.ok) return [];
			return res.json();
		},
		enabled: !!session,
	});

	const rateMutation = useMutation({
		mutationFn: async ({
			rating,
			comment,
		}: {
			rating: number;
			comment?: string;
		}) => {
			const res = await fetch(`/api/recipes/${recipeId}/rating`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ rating, comment }),
			});
			if (!res.ok) throw new Error("Failed to rate recipe");
			return res.json();
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["recipe", recipeId] }),
	});

	if (isLoading || !recipe) {
		return <div className="text-center py-8">Loading...</div>;
	}

	// Check for allergens/intolerances in recipe ingredients
	const allergenWarnings = (
		preferences as Array<{
			id: number;
			ingredientId: number;
			ingredientName: string;
			preferenceType: string;
			note: string | null;
		}>
	).filter(
		(p) =>
			(p.preferenceType === "allergy" || p.preferenceType === "intolerance") &&
			recipe.ingredients.some((ing) => ing.ingredientId === p.ingredientId),
	);

	const calculateScale = () => {
		if (scaleMode === "servings" && targetServings) {
			const newFactor = parseFloat(targetServings) / recipe.baseServings;
			if (!isNaN(newFactor) && newFactor > 0) {
				setScaleFactor(newFactor);
			}
		} else if (
			scaleMode === "ingredient" &&
			targetIngredientId &&
			targetQuantity
		) {
			const baseIngredient = recipe.ingredients.find(
				(i) => i.ingredientId === targetIngredientId,
			);
			if (baseIngredient) {
				const baseQty = parseFloat(baseIngredient.quantity);
				const targetQty = parseFloat(targetQuantity);
				if (!isNaN(baseQty) && !isNaN(targetQty) && baseQty > 0) {
					setScaleFactor(targetQty / baseQty);
				}
			}
		}
	};

	const resetScale = () => {
		setScaleFactor(1);
		setTargetServings("");
		setTargetQuantity("");
		setTargetIngredientId(null);
	};

	const scaleQuantity = (quantity: string) => {
		const num = parseFloat(quantity);
		if (isNaN(num)) return quantity;
		const scaled = num * scaleFactor;
		return scaled % 1 === 0
			? scaled.toString()
			: scaled.toFixed(2).replace(/\.?0+$/, "");
	};

	const formatRating = (rating: string | null) => {
		if (!rating) return "No ratings yet";
		return `${parseFloat(rating).toFixed(1)} / 5`;
	};

	if (isEditing) {
		return (
			<RecipeForm
				recipe={recipe}
				onSuccess={() => {
					setIsEditing(false);
					queryClient.invalidateQueries({ queryKey: ["recipe", recipeId] });
				}}
				onCancel={() => setIsEditing(false)}
			/>
		);
	}

	return (
		<div>
			<div className="flex justify-between items-start mb-4">
				<div>
					<h1 className="text-2xl font-bold">{recipe.title}</h1>
					<p className="text-sm text-muted-foreground">
						by {recipe.authorName} | {recipe.baseServings} servings
						{!recipe.isPublic && " | Private"}
					</p>
				</div>
				<div className="flex gap-2">
					<a href="/recipes">
						<Button variant="outline">Back</Button>
					</a>
					{recipe.isOwner && (
						<Button onPress={() => setIsEditing(true)}>Edit</Button>
					)}
				</div>
			</div>

			{allergenWarnings.length > 0 && (
				<div className="mb-4 p-4 bg-destructive/10 border border-destructive/40 rounded-lg">
					<p className="font-semibold text-destructive mb-2">
						Warning: Contains ingredients you marked as:
					</p>
					<ul className="list-disc list-inside text-sm">
						{allergenWarnings.map((w) => (
							<li key={w.id}>
								<span className="font-medium">{w.ingredientName}</span> -{" "}
								{w.preferenceType}
								{w.note && ` (${w.note})`}
							</li>
						))}
					</ul>
				</div>
			)}

			{recipe.description && (
				<p className="text-muted-foreground mb-6">{recipe.description}</p>
			)}

			<div className="mb-6 p-4 bg-muted/50 rounded-lg">
				<div className="flex justify-between items-center mb-2">
					<span className="font-semibold">Rating</span>
					<span className="text-sm text-muted-foreground">
						{formatRating(recipe.averageRating)} ({recipe.ratingCount} ratings)
					</span>
				</div>
				{session && (
					<div className="flex items-center gap-2">
						<span className="text-sm">Your rating:</span>
						{[1, 2, 3, 4, 5].map((star) => (
							<button
								key={star}
								onClick={() => rateMutation.mutate({ rating: star })}
								className={`text-xl transition-colors ${
									recipe.userRating && star <= recipe.userRating.rating
										? "text-chart-4"
										: "text-muted-foreground hover:text-chart-4"
								}`}
							>
								*
							</button>
						))}
						{recipe.userRating && (
							<span className="text-sm text-muted-foreground ml-2">
								(You rated {recipe.userRating.rating}/5)
							</span>
						)}
					</div>
				)}
			</div>

			<div className="mb-6 p-4 border border-border rounded-lg">
				<h2 className="font-semibold mb-3">Scale Recipe</h2>
				<div className="flex flex-col gap-4">
					<div className="flex gap-4">
						<label className="flex items-center gap-2">
							<input
								type="radio"
								name="scaleMode"
								checked={scaleMode === "servings"}
								onChange={() => setScaleMode("servings")}
							/>
							<span className="text-sm">By Servings</span>
						</label>
						<label className="flex items-center gap-2">
							<input
								type="radio"
								name="scaleMode"
								checked={scaleMode === "ingredient"}
								onChange={() => setScaleMode("ingredient")}
							/>
							<span className="text-sm">By Ingredient</span>
						</label>
					</div>

					{scaleMode === "servings" ? (
						<div className="flex gap-2 items-end">
							<div className="flex-1">
								<TextField value={targetServings} onChange={setTargetServings}>
									<Label>Desired Servings</Label>
									<Input
										type="number"
										min="1"
										step="1"
										placeholder={recipe.baseServings.toString()}
									/>
								</TextField>
							</div>
							<Button onPress={calculateScale}>Scale</Button>
						</div>
					) : (
						<div className="flex flex-col gap-2">
							<div className="flex flex-col gap-2">
								<Label>Scale to Ingredient Amount</Label>
								<select
									value={targetIngredientId ?? ""}
									onChange={(e) =>
										setTargetIngredientId(
											e.target.value ? parseInt(e.target.value) : null,
										)
									}
									className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
								>
									<option value="">Select ingredient...</option>
									{recipe.ingredients.map((ing) => (
										<option key={ing.ingredientId} value={ing.ingredientId}>
											{ing.ingredientName} ({ing.quantity} {ing.unit})
										</option>
									))}
								</select>
							</div>
							<div className="flex gap-2 items-end">
								<div className="flex-1">
									<TextField
										value={targetQuantity}
										onChange={setTargetQuantity}
									>
										<Label>Desired Quantity</Label>
										<Input
											type="number"
											min="0"
											step="0.01"
											placeholder="Amount you have"
										/>
									</TextField>
								</div>
								<Button onPress={calculateScale}>Scale</Button>
							</div>
						</div>
					)}

					{scaleFactor !== 1 && (
						<div className="flex justify-between items-center text-sm">
							<span className="text-primary font-medium">
								Scaled {scaleFactor.toFixed(2)}x (
								{Math.round(recipe.baseServings * scaleFactor)} servings)
							</span>
							<Button variant="outline" size="sm" onPress={resetScale}>
								Reset
							</Button>
						</div>
					)}
				</div>
			</div>

			<div className="mb-6">
				<h2 className="font-semibold mb-3">Ingredients</h2>
				<ul className="space-y-2">
					{recipe.ingredients.map((ing) => {
						const prefList = preferences as Array<{
							ingredientId: number;
							preferenceType: string;
						}>;
						const preference = prefList.find(
							(p) => p.ingredientId === ing.ingredientId,
						);
						const isAllergen =
							preference?.preferenceType === "allergy" ||
							preference?.preferenceType === "intolerance";
						const isDisliked = preference?.preferenceType === "dislike";
						const isLiked = preference?.preferenceType === "like";

						return (
							<li
								key={ing.id}
								className={`flex items-center gap-2 p-2 rounded ${
									isAllergen
										? "bg-destructive/10 border border-destructive/30"
										: isDisliked
											? "bg-secondary/50"
											: isLiked
												? "bg-chart-1/10"
												: ""
								}`}
							>
								<span
									className={`font-medium ${scaleFactor !== 1 ? "text-primary" : ""}`}
								>
									{scaleQuantity(ing.quantity)} {ing.unit}
								</span>
								<span>{ing.ingredientName}</span>
								{ing.note && (
									<span className="text-sm text-muted-foreground">
										({ing.note})
									</span>
								)}
								<span
									className={`text-xs px-1.5 py-0.5 rounded border ${getCategoryColor(ing.ingredientCategory)}`}
								>
									{getCategoryLabel(ing.ingredientCategory)}
								</span>
								{isAllergen && preference && (
									<span className="text-xs px-1.5 py-0.5 rounded bg-destructive text-destructive-foreground">
										{preference.preferenceType}
									</span>
								)}
							</li>
						);
					})}
				</ul>
			</div>

			<div>
				<h2 className="font-semibold mb-3">Instructions</h2>
				<div className="prose prose-sm max-w-none whitespace-pre-wrap text-foreground">
					{recipe.instructions}
				</div>
			</div>
		</div>
	);
}

// Recipe Create/Edit Form
function RecipeForm({
	recipe,
	onSuccess,
	onCancel,
}: {
	recipe?: RecipeDetail;
	onSuccess: () => void;
	onCancel: () => void;
}) {
	const [title, setTitle] = useState(recipe?.title ?? "");
	const [description, setDescription] = useState(recipe?.description ?? "");
	const [instructions, setInstructions] = useState(recipe?.instructions ?? "");
	const [baseServings, setBaseServings] = useState(
		recipe?.baseServings?.toString() ?? "4",
	);
	const [isPublic, setIsPublic] = useState(recipe?.isPublic ?? true);
	const [ingredients, setIngredients] = useState<
		Array<{
			ingredientId: number | null;
			ingredientName?: string;
			quantity: string;
			unit: string;
			note: string;
			isNew?: boolean;
			newName?: string;
			newCategory?: string;
		}>
	>(
		recipe?.ingredients.map((i) => ({
			ingredientId: i.ingredientId,
			ingredientName: i.ingredientName,
			quantity: i.quantity,
			unit: i.unit,
			note: i.note ?? "",
		})) ?? [],
	);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	const { data: allIngredients = [] } = useQuery<Ingredient[]>({
		queryKey: ["ingredients"],
		queryFn: async () => {
			const res = await api.api.ingredients.$get();
			if (!res.ok) throw new Error("Failed to fetch ingredients");
			return res.json() as Promise<Ingredient[]>;
		},
	});

	const addIngredientRow = () => {
		setIngredients([
			...ingredients,
			{ ingredientId: null, quantity: "", unit: "", note: "" },
		]);
	};

	const removeIngredientRow = (index: number) => {
		setIngredients(ingredients.filter((_, i) => i !== index));
	};

	const updateIngredient = (index: number, field: string, value: unknown) => {
		setIngredients(
			ingredients.map((ing, i) =>
				i === index ? { ...ing, [field]: value } : ing,
			),
		);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);

		try {
			const processedIngredients = [];
			for (const ing of ingredients) {
				if (ing.isNew && ing.newName) {
					const ingredientRes = await api.api.ingredients.$post({
						json: {
							name: ing.newName,
							category: ing.newCategory || undefined,
						},
					});
					if (!ingredientRes.ok) {
						throw new Error("Failed to create ingredient");
					}
					const newIng = (await ingredientRes.json()) as { id: number };
					processedIngredients.push({
						ingredientId: newIng.id,
						quantity: parseFloat(ing.quantity),
						unit: ing.unit,
						note: ing.note || undefined,
					});
				} else if (ing.ingredientId) {
					processedIngredients.push({
						ingredientId: ing.ingredientId,
						quantity: parseFloat(ing.quantity),
						unit: ing.unit,
						note: ing.note || undefined,
					});
				}
			}

			if (recipe) {
				const res = await fetch(`/api/recipes/${recipe.id}`, {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						title,
						description: description || undefined,
						instructions,
						baseServings: parseInt(baseServings),
						isPublic,
						ingredients: processedIngredients,
					}),
				});
				if (!res.ok) throw new Error("Failed to update recipe");
			} else {
				const res = await api.api.recipes.$post({
					json: {
						title,
						description: description || undefined,
						instructions,
						baseServings: parseInt(baseServings),
						isPublic,
						ingredients: processedIngredients,
					},
				});
				if (!res.ok) throw new Error("Failed to create recipe");
			}

			onSuccess();
		} catch (err) {
			setError(err instanceof Error ? err.message : "An error occurred");
		} finally {
			setLoading(false);
		}
	};

	const groupedIngredients = allIngredients.reduce(
		(acc, ing) => {
			const cat = ing.category ?? "other";
			if (!acc[cat]) acc[cat] = [];
			acc[cat].push(ing);
			return acc;
		},
		{} as Record<string, Ingredient[]>,
	);

	return (
		<form
			onSubmit={handleSubmit}
			className="mb-6 p-4 border border-border rounded-lg bg-card space-y-4"
		>
			<h2 className="font-semibold text-lg">
				{recipe ? "Edit Recipe" : "Create Recipe"}
			</h2>

			{error && (
				<div className="p-3 bg-destructive/10 border border-destructive text-destructive rounded-md text-sm">
					{error}
				</div>
			)}

			<TextField value={title} onChange={setTitle}>
				<Label>Title</Label>
				<Input type="text" placeholder="Recipe title" required />
			</TextField>

			<TextField value={description} onChange={setDescription}>
				<Label>Description (optional)</Label>
				<Input type="text" placeholder="Brief description" />
			</TextField>

			<div className="grid grid-cols-2 gap-4">
				<TextField value={baseServings} onChange={setBaseServings}>
					<Label>Servings</Label>
					<Input type="number" min="1" required />
				</TextField>

				<div className="flex items-end pb-2">
					<label className="flex items-center gap-2 cursor-pointer">
						<input
							type="checkbox"
							checked={isPublic}
							onChange={(e) => setIsPublic(e.target.checked)}
							className="rounded border-border"
						/>
						<span className="text-sm">Public recipe</span>
					</label>
				</div>
			</div>

			<div className="space-y-3">
				<div className="flex justify-between items-center">
					<Label>Ingredients</Label>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onPress={addIngredientRow}
					>
						Add Ingredient
					</Button>
				</div>

				{ingredients.map((ing, index) => (
					<div
						key={index}
						className="flex gap-2 items-start p-3 bg-muted/50 rounded-lg"
					>
						<div className="flex-1 space-y-2">
							{ing.isNew ? (
								<div className="grid grid-cols-2 gap-2">
									<TextField
										value={ing.newName ?? ""}
										onChange={(v) => updateIngredient(index, "newName", v)}
									>
										<Label>New Ingredient Name</Label>
										<Input type="text" placeholder="Name" required />
									</TextField>
									<div className="flex flex-col gap-2">
										<Label>Category</Label>
										<select
											value={ing.newCategory ?? ""}
											onChange={(e) =>
												updateIngredient(index, "newCategory", e.target.value)
											}
											className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
										>
											<option value="">Select...</option>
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
									<div className="flex gap-2">
										<select
											value={ing.ingredientId ?? ""}
											onChange={(e) =>
												updateIngredient(
													index,
													"ingredientId",
													e.target.value ? parseInt(e.target.value) : null,
												)
											}
											className="flex h-10 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
											required
										>
											<option value="">Select...</option>
											{Object.entries(groupedIngredients).map(
												([category, ings]) => (
													<optgroup
														key={category}
														label={getCategoryLabel(category)}
													>
														{ings.map((i) => (
															<option key={i.id} value={i.id}>
																{i.name}
															</option>
														))}
													</optgroup>
												),
											)}
										</select>
										<Button
											type="button"
											variant="outline"
											size="sm"
											onPress={() => updateIngredient(index, "isNew", true)}
										>
											New
										</Button>
									</div>
								</div>
							)}

							<div className="grid grid-cols-3 gap-2">
								<TextField
									value={ing.quantity}
									onChange={(v) => updateIngredient(index, "quantity", v)}
								>
									<Label>Qty</Label>
									<Input
										type="number"
										step="0.01"
										min="0"
										placeholder="1"
										required
									/>
								</TextField>
								<TextField
									value={ing.unit}
									onChange={(v) => updateIngredient(index, "unit", v)}
								>
									<Label>Unit</Label>
									<Input type="text" placeholder="cups" required />
								</TextField>
								<TextField
									value={ing.note}
									onChange={(v) => updateIngredient(index, "note", v)}
								>
									<Label>Note</Label>
									<Input type="text" placeholder="optional" />
								</TextField>
							</div>
						</div>

						<Button
							type="button"
							variant="destructive"
							size="sm"
							onPress={() => removeIngredientRow(index)}
							className="mt-6"
						>
							X
						</Button>
					</div>
				))}
			</div>

			<div className="flex flex-col gap-2">
				<Label>Instructions</Label>
				<textarea
					value={instructions}
					onChange={(e) => setInstructions(e.target.value)}
					placeholder="Step-by-step instructions..."
					className="flex min-h-[150px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
					required
				/>
			</div>

			<div className="flex gap-2">
				<Button type="submit" isDisabled={loading}>
					{loading ? "Saving..." : recipe ? "Update Recipe" : "Create Recipe"}
				</Button>
				<Button type="button" variant="outline" onPress={onCancel}>
					Cancel
				</Button>
			</div>
		</form>
	);
}

export const recipesRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/recipes",
	component: RecipesPage,
});

export const recipeDetailRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/recipes/$recipeId",
	component: RecipeDetailPage,
});
