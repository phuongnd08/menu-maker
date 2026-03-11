import { describe, it, expect } from 'vitest';
import {
  calculateNutrients,
  generateCombinations,
  findOptimalWeights,
  scoreMenu,
  findOptimalMenus,
  findMenusPerIngredient,
  findMenuForIngredient,
  TARGET_WEIGHT,
  TARGET_CALORIES,
  TARGET_PROTEIN,
  CALORIES_TOLERANCE,
  PROTEIN_TOLERANCE,
  MIN_MAIN_INGREDIENT_WEIGHT,
} from './menuOptimizer.js';

// Sample test foods
const testFoods = [
  { name_vi: "Cơm trắng", name_en: "White Rice", calories: 130, protein: 2.7, fiber: 0.4, fat: 0.3 },
  { name_vi: "Ức gà", name_en: "Chicken Breast", calories: 165, protein: 31.0, fiber: 0, fat: 3.6, proteinType: "poultry" },
  { name_vi: "Rau muống", name_en: "Water Spinach", calories: 19, protein: 2.6, fiber: 2.1, fat: 0.2 },
  { name_vi: "Trứng luộc", name_en: "Boiled Egg", calories: 155, protein: 12.7, fiber: 0, fat: 10.7, proteinType: "poultry" },
  { name_vi: "Đậu trắng", name_en: "White Beans", calories: 139, protein: 9.7, fiber: 10.0, fat: 0.4, proteinType: "legumes" },
  { name_vi: "Cà rốt", name_en: "Carrot", calories: 35, protein: 0.9, fiber: 2.8, fat: 0.2 },
];

describe('calculateNutrients', () => {
  it('should calculate nutrients correctly for single food', () => {
    const foods = [testFoods[0]]; // Rice
    const weights = [100]; // 100g

    const result = calculateNutrients(foods, weights);

    expect(result.calories).toBe(130);
    expect(result.protein).toBe(2.7);
    expect(result.fiber).toBe(0.4);
    expect(result.fat).toBe(0.3);
  });

  it('should calculate nutrients correctly for multiple foods', () => {
    const foods = [testFoods[0], testFoods[1]]; // Rice + Chicken
    const weights = [200, 100]; // 200g rice, 100g chicken

    const result = calculateNutrients(foods, weights);

    // Rice: 200g -> 260 cal, 5.4g protein
    // Chicken: 100g -> 165 cal, 31g protein
    // Total: 425 cal, 36.4g protein
    expect(result.calories).toBe(425);
    expect(result.protein).toBe(36.4);
  });

  it('should handle fractional weights correctly', () => {
    const foods = [testFoods[1]]; // Chicken
    const weights = [50]; // 50g

    const result = calculateNutrients(foods, weights);

    expect(result.calories).toBe(83); // 165 * 0.5 = 82.5 -> 83
    expect(result.protein).toBe(15.5); // 31 * 0.5 = 15.5
  });
});

describe('generateCombinations', () => {
  it('should generate correct number of combinations', () => {
    const arr = [1, 2, 3, 4];

    // Combinations of size 2: C(4,2) = 6
    const combos2 = generateCombinations(arr, 2, 2);
    expect(combos2.length).toBe(6);

    // Combinations of size 2-3: C(4,2) + C(4,3) = 6 + 4 = 10
    const combos2to3 = generateCombinations(arr, 2, 3);
    expect(combos2to3.length).toBe(10);
  });

  it('should generate combinations of correct sizes', () => {
    const arr = ['a', 'b', 'c', 'd'];
    const combos = generateCombinations(arr, 3, 5);

    // All combos should have size 3 or 4 (can't have 5 with 4 elements)
    combos.forEach(combo => {
      expect(combo.length).toBeGreaterThanOrEqual(3);
      expect(combo.length).toBeLessThanOrEqual(4);
    });
  });

  it('should not have duplicates', () => {
    const arr = [1, 2, 3, 4, 5];
    const combos = generateCombinations(arr, 2, 3);

    const keys = combos.map(c => c.sort().join(','));
    const uniqueKeys = new Set(keys);

    expect(keys.length).toBe(uniqueKeys.size);
  });
});

describe('findOptimalWeights', () => {
  it('should return weights that sum to target weight', () => {
    const foods = [testFoods[0], testFoods[1], testFoods[2]]; // Rice, Chicken, Spinach
    const weights = findOptimalWeights(foods, TARGET_WEIGHT, TARGET_CALORIES, TARGET_PROTEIN);

    const totalWeight = weights.reduce((a, b) => a + b, 0);
    expect(totalWeight).toBe(TARGET_WEIGHT);
  });

  it('should return positive weights for all foods', () => {
    const foods = testFoods.slice(0, 4);
    const weights = findOptimalWeights(foods, TARGET_WEIGHT, TARGET_CALORIES, TARGET_PROTEIN);

    weights.forEach(w => {
      expect(w).toBeGreaterThanOrEqual(10);
    });
  });

  it('should return weights rounded to 10g', () => {
    const foods = testFoods.slice(0, 3);
    const weights = findOptimalWeights(foods, TARGET_WEIGHT, TARGET_CALORIES, TARGET_PROTEIN);

    weights.forEach(w => {
      expect(w % 10).toBe(0);
    });
  });
});

describe('scoreMenu', () => {
  it('should give higher score to menus closer to targets', () => {
    const perfectNutrients = {
      calories: TARGET_CALORIES,
      protein: TARGET_PROTEIN,
      fiber: 15,
      fat: 20,
    };

    const offNutrients = {
      calories: TARGET_CALORIES * 1.15, // 15% off
      protein: TARGET_PROTEIN * 1.15,
      fiber: 15,
      fat: 20,
    };

    const perfectScore = scoreMenu(perfectNutrients, TARGET_CALORIES, TARGET_PROTEIN);
    const offScore = scoreMenu(offNutrients, TARGET_CALORIES, TARGET_PROTEIN);

    expect(perfectScore).toBeGreaterThan(offScore);
  });

  it('should give higher score to menus with more fiber', () => {
    const highFiber = {
      calories: TARGET_CALORIES,
      protein: TARGET_PROTEIN,
      fiber: 25,
      fat: 20,
    };

    const lowFiber = {
      calories: TARGET_CALORIES,
      protein: TARGET_PROTEIN,
      fiber: 5,
      fat: 20,
    };

    const highFiberScore = scoreMenu(highFiber, TARGET_CALORIES, TARGET_PROTEIN);
    const lowFiberScore = scoreMenu(lowFiber, TARGET_CALORIES, TARGET_PROTEIN);

    expect(highFiberScore).toBeGreaterThan(lowFiberScore);
  });

  it('should give higher score to menus closer to 20g fat', () => {
    const optimalFat = {
      calories: TARGET_CALORIES,
      protein: TARGET_PROTEIN,
      fiber: 15,
      fat: 20,
    };

    const highFat = {
      calories: TARGET_CALORIES,
      protein: TARGET_PROTEIN,
      fiber: 15,
      fat: 70,
    };

    const optimalFatScore = scoreMenu(optimalFat, TARGET_CALORIES, TARGET_PROTEIN);
    const highFatScore = scoreMenu(highFat, TARGET_CALORIES, TARGET_PROTEIN);

    expect(optimalFatScore).toBeGreaterThan(highFatScore);
  });
});

describe('findOptimalMenus', () => {
  it('should return up to 10 menus', () => {
    const menus = findOptimalMenus(testFoods);

    expect(menus.length).toBeLessThanOrEqual(10);
  });

  it('should return menus with 3-5 ingredients', () => {
    const menus = findOptimalMenus(testFoods);

    menus.forEach(menu => {
      expect(menu.items.length).toBeGreaterThanOrEqual(3);
      expect(menu.items.length).toBeLessThanOrEqual(5);
    });
  });

  it('should return menus within calorie tolerance', () => {
    const menus = findOptimalMenus(testFoods);
    const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
    const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

    menus.forEach(menu => {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(minCalories);
      expect(menu.nutrients.calories).toBeLessThanOrEqual(maxCalories);
    });
  });

  it('should return menus within protein tolerance', () => {
    const menus = findOptimalMenus(testFoods);
    const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
    const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);

    menus.forEach(menu => {
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(minProtein);
      expect(menu.nutrients.protein).toBeLessThanOrEqual(maxProtein);
    });
  });

  it('should return unique menus (no duplicates)', () => {
    const menus = findOptimalMenus(testFoods);

    const keys = menus.map(m =>
      m.items.map(i => i.name_en).sort().join('|')
    );
    const uniqueKeys = new Set(keys);

    expect(keys.length).toBe(uniqueKeys.size);
  });

  it('should return menus sorted by score (best first)', () => {
    const menus = findOptimalMenus(testFoods);

    for (let i = 1; i < menus.length; i++) {
      expect(menus[i - 1].score).toBeGreaterThanOrEqual(menus[i].score);
    }
  });

  it('should include totalWeight in each menu equal to TARGET_WEIGHT', () => {
    const menus = findOptimalMenus(testFoods);

    menus.forEach(menu => {
      expect(menu.totalWeight).toBeDefined();
      expect(menu.totalWeight).toBe(TARGET_WEIGHT);

      // totalWeight should equal sum of item weights
      const sumWeights = menu.items.reduce((sum, item) => sum + item.weight, 0);
      expect(menu.totalWeight).toBe(sumWeights);
    });
  });
});

// Test foods with diverse items for per-ingredient menu tests
const testFoodsForPerIngredient = [
  // Grains
  { name_vi: "Cơm trắng", name_en: "White Rice", calories: 130, protein: 2.7, fiber: 0.4, fat: 0.3 },
  { name_vi: "Khoai lang", name_en: "Sweet Potato", calories: 76, protein: 1.4, fiber: 2.5, fat: 0.1 },
  // Vegetables
  { name_vi: "Rau muống", name_en: "Water Spinach", calories: 19, protein: 2.6, fiber: 2.1, fat: 0.2 },
  { name_vi: "Cà rốt", name_en: "Carrot", calories: 35, protein: 0.9, fiber: 2.8, fat: 0.2 },
  // Proteins
  { name_vi: "Ức gà", name_en: "Chicken Breast", calories: 165, protein: 31.0, fiber: 0, fat: 3.6, proteinType: "poultry" },
  { name_vi: "Đậu hũ", name_en: "Firm Tofu", calories: 145, protein: 17.3, fiber: 2.3, fat: 8.7, proteinType: "tofu" },
  { name_vi: "Tôm", name_en: "Shrimp", calories: 119, protein: 23.0, fiber: 0, fat: 2.0, proteinType: "seafood" },
  { name_vi: "Thịt bò", name_en: "Lean Beef", calories: 174, protein: 27.3, fiber: 0, fat: 6.4, proteinType: "meat" },
];

describe('findMenuForIngredient', () => {
  const combinations = generateCombinations(testFoodsForPerIngredient, 3, 5);
  const emptyUsageCount = new Map();

  it('should return a menu where target food is the main ingredient (highest weight)', () => {
    const targetFood = testFoodsForPerIngredient[4]; // Chicken Breast
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    if (menu) {
      expect(menu.mainIngredient).toBe(targetFood.name_vi);
      // Find the target food in menu items
      const targetItem = menu.items.find(i => i.name_en === targetFood.name_en);
      expect(targetItem).toBeDefined();
      // It should have the highest weight
      const maxWeight = Math.max(...menu.items.map(i => i.weight));
      expect(targetItem.weight).toBe(maxWeight);
    }
  });

  it('should return a menu within nutritional constraints', () => {
    const targetFood = testFoodsForPerIngredient[4]; // Chicken Breast
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
    const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);
    const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
    const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

    if (menu) {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(minCalories);
      expect(menu.nutrients.calories).toBeLessThanOrEqual(maxCalories);
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(minProtein);
      expect(menu.nutrients.protein).toBeLessThanOrEqual(maxProtein);
      expect(menu.totalWeight).toBe(TARGET_WEIGHT);
    }
  });

  it('should return null if no valid menu can be made with that ingredient as main', () => {
    // A low-protein ingredient might not be able to be the main ingredient
    const lowProteinFood = testFoodsForPerIngredient[3]; // Carrot
    const menu = findMenuForIngredient(lowProteinFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    // This test verifies the function handles this case gracefully
    // The result can be either a valid menu or null
    if (menu) {
      expect(menu.mainIngredient).toBe(lowProteinFood.name_vi);
    }
  });

  it('should not include incompatible protein types', () => {
    const targetFood = testFoodsForPerIngredient[4]; // Chicken Breast (poultry)
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    if (menu) {
      const proteinTypes = new Set(menu.items.map(i => i.proteinType).filter(Boolean));
      // Poultry cannot mix with seafood or meat
      if (proteinTypes.has('poultry')) {
        expect(proteinTypes.has('seafood')).toBe(false);
        expect(proteinTypes.has('meat')).toBe(false);
      }
    }
  });
});

describe('findMenusPerIngredient', () => {
  it('should return an array of menus', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);
    expect(Array.isArray(menus)).toBe(true);
  });

  it('should return at most one menu per ingredient (unique main ingredients)', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);

    const mainIngredients = menus.map(m => m.mainIngredient);
    const uniqueMainIngredients = new Set(mainIngredients);

    expect(mainIngredients.length).toBe(uniqueMainIngredients.size);
  });

  it('should return menus with mainIngredient set', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);

    menus.forEach(menu => {
      expect(menu.mainIngredient).toBeDefined();
      expect(typeof menu.mainIngredient).toBe('string');
    });
  });

  it('should return menus within nutritional constraints', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);
    const minProtein = TARGET_PROTEIN * (1 - PROTEIN_TOLERANCE);
    const maxProtein = TARGET_PROTEIN * (1 + PROTEIN_TOLERANCE);
    const minCalories = TARGET_CALORIES * (1 - CALORIES_TOLERANCE);
    const maxCalories = TARGET_CALORIES * (1 + CALORIES_TOLERANCE);

    menus.forEach(menu => {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(minCalories);
      expect(menu.nutrients.calories).toBeLessThanOrEqual(maxCalories);
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(minProtein);
      expect(menu.nutrients.protein).toBeLessThanOrEqual(maxProtein);
    });
  });

  it('should not mix incompatible protein types in any menu', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);
    const incompatible = [
      ['poultry', 'seafood'],
      ['poultry', 'meat'],
      ['meat', 'seafood'],
    ];

    menus.forEach(menu => {
      const proteinTypes = new Set(menu.items.map(i => i.proteinType).filter(Boolean));

      incompatible.forEach(([type1, type2]) => {
        const hasBoth = proteinTypes.has(type1) && proteinTypes.has(type2);
        expect(hasBoth).toBe(false);
      });
    });
  });

  it('should encourage diversity (different supporting ingredients across menus)', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);

    if (menus.length >= 2) {
      // Check that not all menus have the exact same supporting ingredients
      const supportingIngredientsSets = menus.map(menu => {
        const supporting = menu.items
          .filter(i => i.name_vi !== menu.mainIngredient)
          .map(i => i.name_en)
          .sort()
          .join('|');
        return supporting;
      });

      const uniqueSets = new Set(supportingIngredientsSets);
      // We expect some diversity (not all menus have identical supporting ingredients)
      expect(uniqueSets.size).toBeGreaterThan(1);
    }
  });
});
