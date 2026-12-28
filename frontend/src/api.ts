export type Recipe = {
  id: number
  name: string
  category: string
  minutes: number
  equipment: "No cook" | "Microwave" | "Stovetop" | "Oven"
  ingredients: string[]
  steps: string[]
}

export type RecipeMatch = Recipe & {
  match_percentage: number
  matched_ingredients: string[]
  missing_ingredients: string[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, init)
  if (!response.ok) throw new Error('Request failed (' + response.status + ')')
  return response.json() as Promise<T>
}

export const fetchRecipes = (signal: AbortSignal) =>
  request<Recipe[]>('/recipes', { signal })

export const matchRecipes = (ingredients: string[], signal: AbortSignal) =>
  request<RecipeMatch[]>('/recipes/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ingredients }),
    signal,
  })
