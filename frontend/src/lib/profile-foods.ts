export const PROFILE_FOOD_CHIPS = [
  { value: "hotpot", label: "Lẩu" },
  { value: "bbq", label: "Nướng" },
  { value: "snails", label: "Ốc" },
  { value: "seafood", label: "Hải sản" },
  { value: "vegetarian", label: "Món chay" },
] as const;

export type ProfileFoodChipValue = (typeof PROFILE_FOOD_CHIPS)[number]["value"];

const FOOD_LABELS: Record<string, string> = {
  hotpot: "Lẩu",
  bbq: "Nướng",
  snails: "Ốc",
  seafood: "Hải sản",
  vegetarian: "Món chay",
  seafood_snails: "Hải sản",
  light_snacks: "Ăn nhẹ",
  cold_cuts_cheese: "Khai vị",
};

export function foodLabel(value: string) {
  return FOOD_LABELS[value] ?? value;
}

export function formatFoodLine(foods: string[]) {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const food of foods) {
    const label = foodLabel(food);
    if (seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  return labels.join(" · ");
}

export function foodsForEdit(foods: string[]): ProfileFoodChipValue[] {
  const allowed = new Set<string>(PROFILE_FOOD_CHIPS.map((chip) => chip.value));
  const mapped = foods.map((food) =>
    food === "seafood_snails" ? "seafood" : food,
  );
  const next: ProfileFoodChipValue[] = [];
  for (const food of mapped) {
    if (!allowed.has(food)) continue;
    if (next.includes(food as ProfileFoodChipValue)) continue;
    next.push(food as ProfileFoodChipValue);
  }
  return next;
}
