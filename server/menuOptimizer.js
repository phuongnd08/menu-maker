/**
 * Menu Optimizer - Server-side calculation
 * Supports 3 menu types:
 * - Smoothie (50%): 50% nutrition, max 300g
 * - Normal (100%): 100% nutrition, max 500g
 * - Concentrated (150%): 150% nutrition, max 500g
 */

// Base nutritional requirements (100%)
export const BASE_CALORIES = 700; // kcal
export const BASE_PROTEIN = 30; // grams
export const BASE_FIBER = 10; // grams
export const BASE_FAT = 15; // grams

// Tolerance: 10% below for nutrition, 10% above for weight
export const TOLERANCE = 0.10;

// Menu type configurations
export const MENU_TYPES = {
  smoothie: {
    name: 'Sinh tố',
    nutritionMultiplier: 0.5,
    maxWeight: 300,
  },
  normal: {
    name: 'Bình thường',
    nutritionMultiplier: 1.0,
    maxWeight: 500,
  },
  concentrated: {
    name: 'Cô đặc',
    nutritionMultiplier: 1.5,
    maxWeight: 500,
  },
};

// Get requirements for a menu type
export function getRequirements(menuType = 'normal') {
  const config = MENU_TYPES[menuType] || MENU_TYPES.normal;
  const mult = config.nutritionMultiplier;
  return {
    minCalories: BASE_CALORIES * mult * (1 - TOLERANCE),
    minProtein: BASE_PROTEIN * mult * (1 - TOLERANCE),
    minFiber: BASE_FIBER * mult * (1 - TOLERANCE),
    minFat: BASE_FAT * mult * (1 - TOLERANCE),
    maxWeight: config.maxWeight * (1 + TOLERANCE),
  };
}

// Legacy exports for backward compatibility
export const MIN_CALORIES = BASE_CALORIES;
export const MIN_PROTEIN = BASE_PROTEIN;
export const MIN_FIBER = BASE_FIBER;
export const MIN_FAT = BASE_FAT;
export const MAX_WEIGHT = 500;
export const MIN_CALORIES_WITH_TOLERANCE = BASE_CALORIES * (1 - TOLERANCE);
export const MIN_PROTEIN_WITH_TOLERANCE = BASE_PROTEIN * (1 - TOLERANCE);
export const MIN_FIBER_WITH_TOLERANCE = BASE_FIBER * (1 - TOLERANCE);
export const MIN_FAT_WITH_TOLERANCE = BASE_FAT * (1 - TOLERANCE);
export const MAX_WEIGHT_WITH_TOLERANCE = MAX_WEIGHT * (1 + TOLERANCE);

export const MAX_INGREDIENTS = 4;
export const MIN_INGREDIENTS = 3;
export const MIN_MAIN_INGREDIENT_WEIGHT = 50; // Main ingredient must have at least 50g
export const MIN_WEIGHT_OIL = 10; // Oils can be as low as 10g
export const MIN_WEIGHT_DEFAULT = 50; // Other foods need at least 50g
export const MAX_WEIGHT_PROTEIN_POWDER = 30; // Protein powder max 30g per serving

/**
 * Get minimum weight for a food based on its category
 */
export function getMinWeight(food) {
  if (food.category === 'oils') return MIN_WEIGHT_OIL;
  if (food.category === 'sweeteners') return MIN_WEIGHT_OIL; // Sweeteners can be as low as 10g
  if (food.proteinType === 'powder') return 10; // Protein powder min 10g
  return MIN_WEIGHT_DEFAULT;
}

/**
 * Get maximum weight for a food (null means no limit)
 */
export function getMaxWeight(food) {
  if (food.proteinType === 'powder') return MAX_WEIGHT_PROTEIN_POWDER;
  return null; // No limit for other foods
}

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

/**
 * Find optimal weights that meet all nutritional minimums with minimum total weight
 * Uses iterative optimization to find the lightest menu that meets requirements
 * @param {Array} foods - Array of food items
 * @param {string} menuType - Type of menu: 'smoothie', 'normal', or 'concentrated'
 */
export function findOptimalWeights(foods, menuType = 'normal') {
  const n = foods.length;
  const req = getRequirements(menuType);

  // Start with category-specific minimum weights (10g for oils, 50g for others)
  let weights = foods.map(food => getMinWeight(food));

  // Iteratively increase weights to meet nutritional requirements
  for (let iter = 0; iter < 200; iter++) {
    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Check if we exceed max weight
    if (totalWeight > req.maxWeight) {
      return null; // Can't make a valid menu with this combination
    }

    // Check which requirements are not met
    const needMoreCalories = nutrients.calories < req.minCalories;
    const needMoreProtein = nutrients.protein < req.minProtein;
    const needMoreFiber = nutrients.fiber < req.minFiber;
    const needMoreFat = nutrients.fat < req.minFat;

    // If all requirements are met, we're done
    if (!needMoreCalories && !needMoreProtein && !needMoreFiber && !needMoreFat) {
      break;
    }

    // Find the best food to increase based on what's needed most
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < n; i++) {
      const food = foods[i];

      // Skip if this food has reached its max weight
      const maxWeight = getMaxWeight(food);
      if (maxWeight !== null && weights[i] >= maxWeight) {
        continue;
      }

      let score = 0;

      // Score based on how well this food helps meet deficiencies
      if (needMoreCalories) score += food.calories / 100;
      if (needMoreProtein) score += food.protein * 2; // Prioritize protein
      if (needMoreFiber) score += food.fiber * 1.5;
      if (needMoreFat) score += food.fat;

      // Prefer foods with higher nutrient density (more nutrition per gram)
      const density = (food.calories + food.protein * 4 + food.fiber * 2 + food.fat * 2) / 100;
      score += density * 0.5;

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    // If no food can be increased, we can't meet requirements
    if (bestIdx === -1) {
      return null;
    }

    // Increase the best food's weight
    weights[bestIdx] += 10;
  }

  // Round weights to nearest 10g
  weights = weights.map(w => Math.round(w / 10) * 10);

  // Ensure category-specific minimum and maximum weights
  weights = weights.map((w, i) => {
    const minW = getMinWeight(foods[i]);
    const maxW = getMaxWeight(foods[i]);
    let result = Math.max(minW, w);
    if (maxW !== null) {
      result = Math.min(maxW, result);
    }
    return result;
  });

  return weights;
}

/**
 * Score a menu based on how well it meets requirements
 * Higher score = better menu
 * Prefers: lighter weight, more nutrition above minimums
 */
export function scoreMenu(nutrients, totalWeight) {
  // Base score starts at 1
  let score = 1;

  // Penalty for exceeding max weight (heavier = worse)
  // Weight score: 1.0 at 0g, 0.5 at MAX_WEIGHT, 0 at MAX_WEIGHT_WITH_TOLERANCE
  const weightScore = Math.max(0, 1 - (totalWeight / MAX_WEIGHT_WITH_TOLERANCE));

  // Bonus for exceeding nutritional minimums
  const calorieBonus = Math.max(0, (nutrients.calories - MIN_CALORIES) / MIN_CALORIES) * 0.1;
  const proteinBonus = Math.max(0, (nutrients.protein - MIN_PROTEIN) / MIN_PROTEIN) * 0.15;
  const fiberBonus = Math.max(0, (nutrients.fiber - MIN_FIBER) / MIN_FIBER) * 0.15;
  const fatBonus = Math.max(0, (nutrients.fat - MIN_FAT) / MIN_FAT) * 0.1;

  // Combined score: weight is most important (lighter = better), then nutrition bonuses
  score = (weightScore * 0.5) + (calorieBonus + proteinBonus + fiberBonus + fatBonus) + 0.5;

  return Math.min(1, Math.max(0, score));
}

/**
 * Check if a menu meets all nutritional requirements
 * @param {string} menuType - Type of menu: 'smoothie', 'normal', or 'concentrated'
 */
export function meetsRequirements(nutrients, totalWeight, menuType = 'normal') {
  const req = getRequirements(menuType);
  return (
    nutrients.calories >= req.minCalories &&
    nutrients.protein >= req.minProtein &&
    nutrients.fiber >= req.minFiber &&
    nutrients.fat >= req.minFat &&
    totalWeight <= req.maxWeight
  );
}

// Incompatible protein type combinations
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
 * @param {string} menuType - Type of menu: 'smoothie', 'normal', or 'concentrated'
 */
export function findMenuForIngredient(targetFood, allFoods, combinations, ingredientUsageCount, menuType = 'normal') {
  const candidateMenus = [];

  for (const foods of combinations) {
    // Must contain the target food
    const targetIndex = foods.findIndex(f => f.name_en === targetFood.name_en);
    if (targetIndex === -1) continue;

    // Check for incompatible proteins
    if (hasIncompatibleProteins(foods)) continue;

    const weights = findOptimalWeights(foods, menuType);

    // Skip if no valid weights found
    if (!weights) continue;

    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Check if meets all requirements
    if (!meetsRequirements(nutrients, totalWeight, menuType)) continue;

    // Target food must have the highest weight (be the main ingredient)
    const maxWeight = Math.max(...weights);
    if (weights[targetIndex] < maxWeight) continue;

    // Target food must have at least minimum weight
    if (weights[targetIndex] < MIN_MAIN_INGREDIENT_WEIGHT) continue;

    const baseScore = scoreMenu(nutrients, totalWeight);

    // Calculate diversity penalty based on how often other ingredients have been used
    let diversityPenalty = 0;
    for (const food of foods) {
      if (food.name_en === targetFood.name_en) continue;
      const usageCount = ingredientUsageCount.get(food.name_en) || 0;
      diversityPenalty += usageCount * 0.03;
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
      menuType,
    });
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
export const TARGET_WEIGHT = MAX_WEIGHT;
export const TARGET_CALORIES = MIN_CALORIES;
export const TARGET_PROTEIN = MIN_PROTEIN;
export const CALORIES_TOLERANCE = TOLERANCE;
export const PROTEIN_TOLERANCE = TOLERANCE;

export function findOptimalMenus(allFoods) {
  const validMenus = [];
  const combinations = generateCombinations(allFoods, MIN_INGREDIENTS, MAX_INGREDIENTS);

  for (const foods of combinations) {
    const weights = findOptimalWeights(foods);
    if (!weights) continue;

    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    if (meetsRequirements(nutrients, totalWeight)) {
      const score = scoreMenu(nutrients, totalWeight);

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
