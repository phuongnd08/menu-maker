/**
 * Menu Optimizer - Server-side calculation
 * New approach: One menu per ingredient, with diversity scoring
 */

// Constants
export const TARGET_WEIGHT = 500; // grams
export const TARGET_PROTEIN = 30; // grams
export const TARGET_CALORIES = 700; // kcal
export const TARGET_FAT = 20; // grams
export const PROTEIN_TOLERANCE = 0.10; // ±10%
export const CALORIES_TOLERANCE = 0.10; // ±10%
export const FAT_TOLERANCE = 0.20; // ±20%
export const MAX_INGREDIENTS = 5;
export const MIN_INGREDIENTS = 3;
export const MIN_MAIN_INGREDIENT_WEIGHT = 80; // Main ingredient must have at least 80g

export function calculateNutrients(foods, weights) {
  let totalCalories = 0;
  let totalProtein = 0;
  let totalFiber = 0;
  let totalFat = 0;

  foods.forEach((food, i) => {
    const factor = weights[i] / 100;
    totalCalories += food.calories * factor;
    totalProtein += food.protein * factor;
    totalFiber += food.fiber * factor;
    totalFat += food.fat * factor;
  });

  return {
    calories: Math.round(totalCalories),
    protein: Math.round(totalProtein * 10) / 10,
    fiber: Math.round(totalFiber * 10) / 10,
    fat: Math.round(totalFat * 10) / 10,
  };
}

export function generateCombinations(arr, minSize, maxSize) {
  const results = [];

  function combine(start, combo) {
    if (combo.length >= minSize && combo.length <= maxSize) {
      results.push([...combo]);
    }
    if (combo.length >= maxSize) return;

    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      combine(i + 1, combo);
      combo.pop();
    }
  }

  combine(0, []);
  return results;
}

export function findOptimalWeights(foods, targetWeight, targetCalories, targetProtein) {
  const n = foods.length;

  // Start with equal weight distribution
  let weights = foods.map(() => targetWeight / n);

  // Iteratively adjust to optimize for both calories and protein
  for (let iter = 0; iter < 100; iter++) {
    const nutrients = calculateNutrients(foods, weights);
    const proteinError = targetProtein - nutrients.protein;

    if (Math.abs(proteinError) < 0.5) break;

    // Find foods with highest and lowest protein density
    const proteinDensity = foods.map(f => f.protein);
    const maxProteinIdx = proteinDensity.indexOf(Math.max(...proteinDensity));
    const minProteinIdx = proteinDensity.indexOf(Math.min(...proteinDensity));

    // Adjust weights to get closer to protein target
    const adjustment = Math.min(20, Math.abs(proteinError) * 3);

    if (proteinError > 0) {
      // Need more protein - increase high protein food, decrease low protein
      weights[maxProteinIdx] += adjustment;
      weights[minProteinIdx] -= adjustment;
    } else {
      // Need less protein - decrease high protein food, increase low protein
      weights[maxProteinIdx] -= adjustment;
      weights[minProteinIdx] += adjustment;
    }

    // Ensure minimum weights
    weights = weights.map(w => Math.max(20, w));

    // Normalize to target weight
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    weights = weights.map(w => (w / totalWeight) * targetWeight);
  }

  // Round weights to nearest 10g
  weights = weights.map(w => Math.round(w / 10) * 10);

  // Ensure minimum 10g per ingredient
  weights = weights.map(w => Math.max(10, w));

  // Adjust to ensure total is exactly targetWeight
  const diff = targetWeight - weights.reduce((a, b) => a + b, 0);
  if (diff !== 0) {
    const maxIdx = weights.indexOf(Math.max(...weights));
    weights[maxIdx] += diff;
  }

  return weights;
}

export function scoreMenu(nutrients, targetCalories, targetProtein) {
  const calorieDeviation = Math.abs(nutrients.calories - targetCalories) / targetCalories;
  const proteinDeviation = Math.abs(nutrients.protein - targetProtein) / targetProtein;
  const fatDeviation = Math.abs(nutrients.fat - TARGET_FAT) / TARGET_FAT;

  const fiberScore = Math.min(nutrients.fiber / 30, 1);
  const fatScore = 1 - Math.min(fatDeviation, 1);

  const accuracyScore = 1 - (calorieDeviation * 0.4 + proteinDeviation * 0.4 + fatDeviation * 0.2);

  return (accuracyScore * 0.6) + (fiberScore * 0.25) + (fatScore * 0.15);
}

// Incompatible protein type combinations
// poultry cannot mix with seafood or meat
// meat cannot mix with seafood
const INCOMPATIBLE_TYPES = [
  ['poultry', 'seafood'],
  ['poultry', 'meat'],
  ['meat', 'seafood'],
];

/**
 * Check if a combination of foods has incompatible protein types
 */
function hasIncompatibleProteins(foods) {
  const proteinTypes = new Set(foods.map(f => f.proteinType).filter(Boolean));

  for (const [type1, type2] of INCOMPATIBLE_TYPES) {
    if (proteinTypes.has(type1) && proteinTypes.has(type2)) {
      return true;
    }
  }
  return false;
}

/**
 * Find one optimal menu for a specific ingredient
 * The ingredient should have a significant weight in the menu
 * Diversity is encouraged by penalizing frequently-used ingredients
 */
export function findMenuForIngredient(targetFood, allFoods, combinations, ingredientUsageCount) {
  const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
  const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);
  const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
  const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

  const candidateMenus = [];

  for (const foods of combinations) {
    // Must contain the target food
    const targetIndex = foods.findIndex(f => f.name_en === targetFood.name_en);
    if (targetIndex === -1) continue;

    // Check for incompatible proteins
    if (hasIncompatibleProteins(foods)) continue;

    const weights = findOptimalWeights(foods, TARGET_WEIGHT, TARGET_CALORIES, TARGET_PROTEIN);
    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Target food must have the highest weight (be the main ingredient)
    const maxWeight = Math.max(...weights);
    if (weights[targetIndex] < maxWeight) continue;

    // Target food must have at least minimum weight
    if (weights[targetIndex] < MIN_MAIN_INGREDIENT_WEIGHT) continue;

    // Check all constraints
    if (totalWeight === TARGET_WEIGHT &&
        nutrients.calories >= minCalories && nutrients.calories <= maxCalories &&
        nutrients.protein >= minProtein && nutrients.protein <= maxProtein) {

      const baseScore = scoreMenu(nutrients, TARGET_CALORIES, TARGET_PROTEIN);

      // Calculate diversity penalty based on how often other ingredients have been used
      let diversityPenalty = 0;
      for (const food of foods) {
        if (food.name_en === targetFood.name_en) continue; // Don't penalize the main ingredient
        const usageCount = ingredientUsageCount.get(food.name_en) || 0;
        diversityPenalty += usageCount * 0.03; // 3% penalty per previous usage
      }

      const adjustedScore = Math.max(0, baseScore - diversityPenalty);

      candidateMenus.push({
        items: foods.map((food, i) => ({
          ...food,
          weight: weights[i],
        })),
        totalWeight: Math.round(totalWeight),
        nutrients,
        score: baseScore,
        adjustedScore,
        mainIngredient: targetFood.name_vi,
      });
    }
  }

  // Select the best menu (highest adjusted score)
  if (candidateMenus.length > 0) {
    candidateMenus.sort((a, b) => b.adjustedScore - a.adjustedScore);
    return candidateMenus[0];
  }

  return null;
}

/**
 * Find one optimal menu per ingredient
 * Tracks ingredient usage to encourage diversity across menus
 */
export function findMenusPerIngredient(allFoods) {
  const combinations = generateCombinations(allFoods, MIN_INGREDIENTS, MAX_INGREDIENTS);

  // Track how many times each ingredient has been used
  const ingredientUsageCount = new Map();

  // Result: one menu per ingredient
  const menus = [];

  // For each food item, find the best menu featuring it as the main ingredient
  for (const targetFood of allFoods) {
    const menu = findMenuForIngredient(targetFood, allFoods, combinations, ingredientUsageCount);

    if (menu) {
      menus.push(menu);

      // Update ingredient usage counts
      for (const item of menu.items) {
        const count = ingredientUsageCount.get(item.name_en) || 0;
        ingredientUsageCount.set(item.name_en, count + 1);
      }
    }
  }

  return menus;
}

// Legacy exports for backward compatibility with tests
export const NUM_RESULTS = 10;

export function findOptimalMenus(allFoods) {
  const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
  const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);
  const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
  const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

  const validMenus = [];

  const combinations = generateCombinations(allFoods, MIN_INGREDIENTS, MAX_INGREDIENTS);

  for (const foods of combinations) {
    const weights = findOptimalWeights(foods, TARGET_WEIGHT, TARGET_CALORIES, TARGET_PROTEIN);
    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Check all constraints: weight, calories, protein
    if (totalWeight === TARGET_WEIGHT &&
        nutrients.calories >= minCalories && nutrients.calories <= maxCalories &&
        nutrients.protein >= minProtein && nutrients.protein <= maxProtein) {
      const score = scoreMenu(nutrients, TARGET_CALORIES, TARGET_PROTEIN);

      validMenus.push({
        items: foods.map((food, i) => ({
          ...food,
          weight: weights[i],
        })),
        totalWeight: Math.round(totalWeight),
        nutrients,
        score,
      });
    }
  }

  validMenus.sort((a, b) => b.score - a.score);

  const uniqueMenus = [];
  const seen = new Set();

  for (const menu of validMenus) {
    const key = menu.items.map(i => i.name_en).sort().join('|');
    if (!seen.has(key)) {
      seen.add(key);
      uniqueMenus.push(menu);
    }
    if (uniqueMenus.length >= NUM_RESULTS) break;
  }

  return uniqueMenus;
}
