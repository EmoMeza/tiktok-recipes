export interface Ingredient {
  name: string;
  quantity: string;
  unit: string;
}

export interface Recipe {
  _id: string;
  tiktokUrl: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  title?: string;
  description?: string;
  servings?: number;
  cookTime?: string;
  ingredients: Ingredient[];
  steps: string[];
  createdAt: string;
}
