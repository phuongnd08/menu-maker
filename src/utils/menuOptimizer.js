/**
 * Menu Optimizer
 * Finds optimal food combinations based on constraints
 */

const TARGET_WEIGHT = 500; // grams
const TARGET_PROTEIN = 30; // grams
const TARGET_CALORIES = 2000; // kcal
const PROTEIN_TOLERANCE = 0.10; // ±10%
const CALORIES_TOLERANCE = 0.10; // ±10%
const MAX_INGREDIENTS = 5;
const NUM_RESULTS = 10;

function calculateNutrients(foods, weights) {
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

function generateCombinations(arr, minSize, maxSize) {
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

function findOptimalWeights(foods, targetCalories, targetProtein) {
  const n = foods.length;

  // Start with equal calorie distribution
  const caloriesPerFood = targetCalories / n;
  let weights = foods.map(food => (caloriesPerFood / food.calories) * 100);

  // Iteratively adjust weights to balance calories and protein
  for (let iter = 0; iter < 100; iter++) {
    const nutrients = calculateNutrients(foods, weights);
    const calorieError = targetCalories - nutrients.calories;
    const proteinError = targetProtein - nutrients.protein;

    if (Math.abs(calorieError) < 20 && Math.abs(proteinError) < 1) break;

    // Find highest and lowest protein density foods
    const proteinDensity = foods.map(f => f.protein / f.calories);
    const maxProteinIdx = proteinDensity.indexOf(Math.max(...proteinDensity));
    const minProteinIdx = proteinDensity.indexOf(Math.min(...proteinDensity));

    // Adjust for protein while trying to maintain calories
    if (Math.abs(proteinError) > 1) {
      const adjustment = Math.min(30, Math.abs(proteinError) * 3);

      if (proteinError > 0) {
        // Need more protein - shift weight to high protein food
        weights[maxProteinIdx] += adjustment;
        weights[minProteinIdx] -= adjustment * 0.5;
      } else {
        weights[maxProteinIdx] -= adjustment;
        weights[minProteinIdx] += adjustment * 0.5;
      }
    }

    // Ensure minimum weights
    weights = weights.map(w => Math.max(20, w));

    // Scale to target calories
    const currentCalories = foods.reduce((sum, food, i) =>
      sum + (food.calories * weights[i] / 100), 0);
    const scale = targetCalories / currentCalories;
    weights = weights.map(w => w * scale);
  }

  // Round weights to nearest 10g
  weights = weights.map(w => Math.round(w / 10) * 10);

  // Ensure minimum 10g per ingredient
  weights = weights.map(w => Math.max(10, w));

  return weights;
}

function scoreMenu(nutrients, targetCalories, targetProtein) {
  // Score based on how close we are to targets + fiber/fat optimization
  const calorieDeviation = Math.abs(nutrients.calories - targetCalories) / targetCalories;
  const proteinDeviation = Math.abs(nutrients.protein - targetProtein) / targetProtein;

  // Higher fiber is better, moderate fat
  const fiberScore = Math.min(nutrients.fiber / 30, 1); // Cap at 30g fiber
  const fatScore = 1 - Math.min(nutrients.fat / 80, 1); // Penalize high fat

  // Weight: accuracy to targets is most important
  const accuracyScore = 1 - (calorieDeviation * 0.5 + proteinDeviation * 0.5);

  return (accuracyScore * 0.6) + (fiberScore * 0.25) + (fatScore * 0.15);
}

export function findOptimalMenus(allFoods) {
  const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
  const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);
  const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
  const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

  const validMenus = [];

  // Generate combinations of 3-5 foods
  const combinations = generateCombinations(allFoods, 3, MAX_INGREDIENTS);

  for (const foods of combinations) {
    const weights = findOptimalWeights(foods, TARGET_CALORIES, TARGET_PROTEIN);
    const nutrients = calculateNutrients(foods, weights);
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    // Check calories and protein constraints
    if (nutrients.calories >= minCalories && nutrients.calories <= maxCalories &&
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

  // Sort by score (best first) and return top results
  validMenus.sort((a, b) => b.score - a.score);

  // Remove similar menus (same foods in different order)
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
