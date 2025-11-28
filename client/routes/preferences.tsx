import { useState } from "react";
import { createRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { rootRoute } from "@/components/layout.tsx";
import { Button } from "@/components/ui/button";
import { TextField, Input } from "@/components/ui/textfield";
import { Label } from "@/components/ui/field";
import { useSession } from "@/lib/auth";
import { api, getCategoryLabel } from "@/lib/api";

type Ingredient = {
	id: number;
	name: string;
	category: string | null;
	defaultShelfLifeDays: number | null;
};

type UserPreference = {
	id: number;
	ingredientId: number;
	ingredientName: string;
	ingredientCategory: string | null;
	preferenceType: string;
	note: string | null;
	createdAt: string;
};

const PREFERENCE_TYPES = [
	{
		value: "like",
		label: "Like",
		color: "bg-chart-1/20 text-chart-1 border-chart-1/30",
	},
	{
		value: "dislike",
		label: "Dislike",
		color: "bg-secondary/80 text-secondary-foreground border-secondary",
	},
	{
		value: "allergy",
		label: "Allergy",
		color: "bg-destructive/20 text-destructive border-destructive/30",
	},
	{
		value: "intolerance",
		label: "Intolerance",
		color: "bg-accent/20 text-accent-foreground border-accent/30",
	},
] as const;

function PreferencesPage() {
	const { data: session, isPending: sessionLoading } = useSession();
	const queryClient = useQueryClient();
	const [showAddForm, setShowAddForm] = useState(false);

	const { data: preferences = [], isLoading: prefsLoading } = useQuery({
		queryKey: ["userPreferences"],
		queryFn: async () => {
			const res = await api.api.user.preferences.$get();
			if (!res.ok) throw new Error("Failed to fetch preferences");
			return res.json();
		},
		enabled: !!session,
	});

	const { data: ingredients = [] } = useQuery<Ingredient[]>({
		queryKey: ["ingredients"],
		queryFn: async () => {
			const res = await api.api.ingredients.$get();
			if (!res.ok) throw new Error("Failed to fetch ingredients");
			return res.json() as Promise<Ingredient[]>;
		},
		enabled: !!session,
	});

	const deleteMutation = useMutation({
		mutationFn: async (ingredientId: number) => {
			const res = await api.api.user.preferences[":ingredientId"].$delete({
				param: { ingredientId: ingredientId.toString() },
			});
			if (!res.ok) throw new Error("Failed to delete preference");
		},
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["userPreferences"] }),
	});

	// Redirect to login if not authenticated
	if (!sessionLoading && !session) {
		window.location.href = "/login";
		return null;
	}

	if (sessionLoading || prefsLoading) {
		return <div className="text-center py-8">Loading...</div>;
	}

	// Group preferences by type
	const groupedPreferences = (preferences as UserPreference[]).reduce(
		(acc, pref) => {
			const type = pref.preferenceType;
			if (!acc[type]) acc[type] = [];
			acc[type].push(pref);
			return acc;
		},
		{} as Record<string, UserPreference[]>,
	);

	const getPreferenceColor = (type: string) => {
		const found = PREFERENCE_TYPES.find((t) => t.value === type);
		return found?.color ?? "bg-muted text-muted-foreground border-border";
	};

	const getPreferenceLabel = (type: string) => {
		const found = PREFERENCE_TYPES.find((t) => t.value === type);
		return found?.label ?? type;
	};

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<div>
					<h1 className="text-2xl font-bold">Food Preferences</h1>
					<p className="text-sm text-muted-foreground">
						Manage your likes, dislikes, allergies, and intolerances
					</p>
				</div>
				<Button onPress={() => setShowAddForm(!showAddForm)}>
					{showAddForm ? "Cancel" : "Add Preference"}
				</Button>
			</div>

			{showAddForm && (
				<AddPreferenceForm
					ingredients={ingredients}
					existingPreferences={preferences as UserPreference[]}
					onSuccess={() => {
						setShowAddForm(false);
						queryClient.invalidateQueries({ queryKey: ["userPreferences"] });
					}}
				/>
			)}

			{(preferences as UserPreference[]).length === 0 ? (
				<div className="text-center py-12 text-muted-foreground">
					<p className="mb-4">No preferences set yet.</p>
					<p className="text-sm">
						Add your food preferences to get personalized warnings on recipes
						and better recommendations.
					</p>
				</div>
			) : (
				<div className="space-y-6">
					{/* Allergies first - most important */}
					{["allergy", "intolerance", "dislike", "like"].map((type) => {
						const prefs = groupedPreferences[type];
						if (!prefs || prefs.length === 0) return null;

						return (
							<div key={type}>
								<h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
									<span
										className={`inline-block px-2 py-0.5 rounded text-xs border ${getPreferenceColor(type)}`}
									>
										{getPreferenceLabel(type)}
									</span>
									<span className="text-xs font-normal">({prefs.length})</span>
								</h2>
								<div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
									{prefs.map((pref) => (
										<div
											key={pref.id}
											className={`p-3 rounded-lg border ${getPreferenceColor(pref.preferenceType)}`}
										>
											<div className="flex justify-between items-start">
												<div>
													<p className="font-medium">{pref.ingredientName}</p>
													<p className="text-xs opacity-75">
														{getCategoryLabel(pref.ingredientCategory)}
													</p>
													{pref.note && (
														<p className="text-sm mt-1 opacity-75">
															{pref.note}
														</p>
													)}
												</div>
												<Button
													variant="ghost"
													size="sm"
													onPress={() =>
														deleteMutation.mutate(pref.ingredientId)
													}
													className="text-xs"
												>
													Remove
												</Button>
											</div>
										</div>
									))}
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}

function AddPreferenceForm({
	ingredients,
	existingPreferences,
	onSuccess,
}: {
	ingredients: Ingredient[];
	existingPreferences: UserPreference[];
	onSuccess: () => void;
}) {
	const [ingredientId, setIngredientId] = useState("");
	const [preferenceType, setPreferenceType] = useState<string>("");
	const [note, setNote] = useState("");
	const [searchQuery, setSearchQuery] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	// Filter out ingredients that already have preferences
	const existingIngredientIds = new Set(
		existingPreferences.map((p) => p.ingredientId),
	);
	const availableIngredients = ingredients.filter(
		(ing) => !existingIngredientIds.has(ing.id),
	);

	// Filter by search
	const filteredIngredients = searchQuery
		? availableIngredients.filter((ing) =>
				ing.name.toLowerCase().includes(searchQuery.toLowerCase()),
			)
		: availableIngredients;

	// Group by category
	const groupedIngredients = filteredIngredients.reduce(
		(acc, ing) => {
			const cat = ing.category ?? "other";
			if (!acc[cat]) acc[cat] = [];
			acc[cat].push(ing);
			return acc;
		},
		{} as Record<string, Ingredient[]>,
	);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);

		try {
			const res = await api.api.user.preferences.$put({
				json: {
					ingredientId: parseInt(ingredientId),
					preferenceType: preferenceType as
						| "like"
						| "dislike"
						| "allergy"
						| "intolerance",
					note: note || undefined,
				},
			});

			if (!res.ok) {
				const data = (await res.json()) as { error?: string };
				throw new Error(data.error || "Failed to add preference");
			}

			onSuccess();
		} catch (err) {
			setError(err instanceof Error ? err.message : "An error occurred");
		} finally {
			setLoading(false);
		}
	};

	return (
		<form
			onSubmit={handleSubmit}
			className="mb-6 p-4 border border-border rounded-lg bg-card space-y-4"
		>
			<h2 className="font-semibold">Add Preference</h2>

			{error && (
				<div className="p-3 bg-destructive/10 border border-destructive text-destructive rounded-md text-sm">
					{error}
				</div>
			)}

			<TextField value={searchQuery} onChange={setSearchQuery}>
				<Label>Search Ingredients</Label>
				<Input type="text" placeholder="Start typing to filter..." />
			</TextField>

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
				{availableIngredients.length === 0 && (
					<p className="text-xs text-muted-foreground">
						All ingredients already have preferences set.
					</p>
				)}
			</div>

			<div className="flex flex-col gap-2">
				<Label>Preference Type</Label>
				<div className="grid grid-cols-2 gap-2">
					{PREFERENCE_TYPES.map((type) => (
						<button
							key={type.value}
							type="button"
							onClick={() => setPreferenceType(type.value)}
							className={`p-3 rounded-lg border text-sm font-medium transition-all ${
								preferenceType === type.value
									? type.color + " ring-2 ring-ring"
									: "bg-card border-border hover:bg-muted"
							}`}
						>
							{type.label}
						</button>
					))}
				</div>
			</div>

			<TextField value={note} onChange={setNote}>
				<Label>Note (optional)</Label>
				<Input
					type="text"
					placeholder="e.g., Severe reaction, mild sensitivity"
				/>
			</TextField>

			<Button
				type="submit"
				isDisabled={loading || !ingredientId || !preferenceType}
			>
				{loading ? "Adding..." : "Add Preference"}
			</Button>
		</form>
	);
}

export const preferencesRoute = createRoute({
	getParentRoute: () => rootRoute,
	path: "/preferences",
	component: PreferencesPage,
});
