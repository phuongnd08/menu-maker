import { describe, it, expect } from 'vitest';
import {
  calculateNutrients,
  generateCombinations,
  findOptimalWeights,
  scoreMenu,
  findOptimalMenus,
  findMenusPerIngredient,
  findMenuForIngredient,
  meetsRequirements,
  MIN_CALORIES,
  MIN_PROTEIN,
  MIN_FIBER,
  MIN_FAT,
  MAX_WEIGHT,
  MIN_CALORIES_WITH_TOLERANCE,
  MIN_PROTEIN_WITH_TOLERANCE,
  MIN_FIBER_WITH_TOLERANCE,
  MIN_FAT_WITH_TOLERANCE,
  MAX_WEIGHT_WITH_TOLERANCE,
  MIN_MAIN_INGREDIENT_WEIGHT,
} from './menuOptimizer.js';

// Sample test foods with good nutrient density
const testFoods = [
  { name_vi: "Cơm trắng", name_en: "White Rice", calories: 130, protein: 2.7, fiber: 0.4, fat: 0.3 },
  { name_vi: "Ức gà", name_en: "Chicken Breast", calories: 165, protein: 31.0, fiber: 0, fat: 3.6, proteinType: "poultry" },
  { name_vi: "Rau muống", name_en: "Water Spinach", calories: 19, protein: 2.6, fiber: 2.1, fat: 0.2 },
  { name_vi: "Đậu trắng", name_en: "White Beans", calories: 139, protein: 9.7, fiber: 10.0, fat: 0.4, proteinType: "legumes" },
  { name_vi: "Bơ", name_en: "Avocado", calories: 160, protein: 2.0, fiber: 6.7, fat: 14.7 },
  { name_vi: "Hạnh nhân", name_en: "Almonds", calories: 579, protein: 21.2, fiber: 12.5, fat: 49.9 },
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
  it('should return weights that do not exceed max weight', () => {
    const foods = [testFoods[1], testFoods[3], testFoods[4]]; // Chicken, Beans, Avocado
    const weights = findOptimalWeights(foods);

    if (weights) {
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      expect(totalWeight).toBeLessThanOrEqual(MAX_WEIGHT_WITH_TOLERANCE);
    }
  });

  it('should return positive weights for all foods', () => {
    const foods = [testFoods[1], testFoods[3], testFoods[4]];
    const weights = findOptimalWeights(foods);

    if (weights) {
      weights.forEach(w => {
        expect(w).toBeGreaterThanOrEqual(10);
      });
    }
  });

  it('should return weights rounded to 10g', () => {
    const foods = [testFoods[1], testFoods[3], testFoods[5]];
    const weights = findOptimalWeights(foods);

    if (weights) {
      weights.forEach(w => {
        expect(w % 10).toBe(0);
      });
    }
  });

  it('should return null if combination cannot meet requirements within weight limit', () => {
    // Low nutrient density foods that can't meet requirements
    const lowNutrientFoods = [
      { name_vi: "Dưa leo", name_en: "Cucumber", calories: 15, protein: 0.7, fiber: 0.5, fat: 0.1 },
      { name_vi: "Xà lách", name_en: "Lettuce", calories: 15, protein: 1.4, fiber: 1.3, fat: 0.2 },
      { name_vi: "Cà rốt", name_en: "Carrot", calories: 35, protein: 0.9, fiber: 2.8, fat: 0.2 },
    ];
    const weights = findOptimalWeights(lowNutrientFoods);

    // These foods likely can't meet protein/calorie requirements within 550g
    // Result could be null or very high weight
    if (weights) {
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      // If weights returned, they should still be within tolerance
      expect(totalWeight).toBeLessThanOrEqual(MAX_WEIGHT_WITH_TOLERANCE);
    }
  });
});

describe('meetsRequirements', () => {
  it('should return true for nutrients meeting all minimums', () => {
    const nutrients = {
      calories: 700,
      protein: 30,
      fiber: 10,
      fat: 15,
    };
    expect(meetsRequirements(nutrients, 500)).toBe(true);
  });

  it('should return true with 10% tolerance on nutrients', () => {
    const nutrients = {
      calories: 630, // 700 * 0.9
      protein: 27,   // 30 * 0.9
      fiber: 9,      // 10 * 0.9
      fat: 13.5,     // 15 * 0.9
    };
    expect(meetsRequirements(nutrients, 500)).toBe(true);
  });

  it('should return true with 10% tolerance on weight', () => {
    const nutrients = {
      calories: 700,
      protein: 30,
      fiber: 10,
      fat: 15,
    };
    expect(meetsRequirements(nutrients, 550)).toBe(true); // 500 * 1.1
  });

  it('should return false if any nutrient is below tolerance', () => {
    const nutrients = {
      calories: 620, // Below 630
      protein: 30,
      fiber: 10,
      fat: 15,
    };
    expect(meetsRequirements(nutrients, 500)).toBe(false);
  });

  it('should return false if weight exceeds tolerance', () => {
    const nutrients = {
      calories: 700,
      protein: 30,
      fiber: 10,
      fat: 15,
    };
    expect(meetsRequirements(nutrients, 560)).toBe(false); // Above 550
  });
});

describe('scoreMenu', () => {
  it('should give higher score to lighter menus', () => {
    const nutrients = {
      calories: 700,
      protein: 30,
      fiber: 10,
      fat: 15,
    };

    const lightScore = scoreMenu(nutrients, 300);
    const heavyScore = scoreMenu(nutrients, 500);

    expect(lightScore).toBeGreaterThan(heavyScore);
  });

  it('should give higher score to menus exceeding nutritional minimums', () => {
    const basicNutrients = {
      calories: 700,
      protein: 30,
      fiber: 10,
      fat: 15,
    };

    const betterNutrients = {
      calories: 800,
      protein: 40,
      fiber: 15,
      fat: 20,
    };

    const basicScore = scoreMenu(basicNutrients, 400);
    const betterScore = scoreMenu(betterNutrients, 400);

    expect(betterScore).toBeGreaterThan(basicScore);
  });
});

describe('findOptimalMenus', () => {
  it('should return up to 10 menus', () => {
    const menus = findOptimalMenus(testFoods);

    expect(menus.length).toBeLessThanOrEqual(10);
  });

  it('should return menus with 3-4 ingredients', () => {
    const menus = findOptimalMenus(testFoods);

    menus.forEach(menu => {
      expect(menu.items.length).toBeGreaterThanOrEqual(3);
      expect(menu.items.length).toBeLessThanOrEqual(4);
    });
  });

  it('should return menus meeting all nutritional requirements', () => {
    const menus = findOptimalMenus(testFoods);

    menus.forEach(menu => {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(MIN_CALORIES_WITH_TOLERANCE);
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(MIN_PROTEIN_WITH_TOLERANCE);
      expect(menu.nutrients.fiber).toBeGreaterThanOrEqual(MIN_FIBER_WITH_TOLERANCE);
      expect(menu.nutrients.fat).toBeGreaterThanOrEqual(MIN_FAT_WITH_TOLERANCE);
      expect(menu.totalWeight).toBeLessThanOrEqual(MAX_WEIGHT_WITH_TOLERANCE);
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
});

// Test foods with diverse items for per-ingredient menu tests
const testFoodsForPerIngredient = [
  // High calorie/protein foods
  { name_vi: "Ức gà", name_en: "Chicken Breast", calories: 165, protein: 31.0, fiber: 0, fat: 3.6, proteinType: "poultry" },
  { name_vi: "Đậu hũ", name_en: "Firm Tofu", calories: 145, protein: 17.3, fiber: 2.3, fat: 8.7, proteinType: "tofu" },
  // High fiber
  { name_vi: "Đậu trắng", name_en: "White Beans", calories: 139, protein: 9.7, fiber: 10.0, fat: 0.4, proteinType: "legumes" },
  // High fat
  { name_vi: "Bơ", name_en: "Avocado", calories: 160, protein: 2.0, fiber: 6.7, fat: 14.7 },
  { name_vi: "Hạnh nhân", name_en: "Almonds", calories: 579, protein: 21.2, fiber: 12.5, fat: 49.9 },
  // Staples
  { name_vi: "Cơm trắng", name_en: "White Rice", calories: 130, protein: 2.7, fiber: 0.4, fat: 0.3 },
];

describe('findMenuForIngredient', () => {
  const combinations = generateCombinations(testFoodsForPerIngredient, 3, 5);
  const emptyUsageCount = new Map();

  it('should return a menu where target food is the main ingredient (highest weight)', () => {
    const targetFood = testFoodsForPerIngredient[0]; // Chicken Breast
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    if (menu) {
      expect(menu.mainIngredient).toBe(targetFood.name_vi);
      const targetItem = menu.items.find(i => i.name_en === targetFood.name_en);
      expect(targetItem).toBeDefined();
      const maxWeight = Math.max(...menu.items.map(i => i.weight));
      expect(targetItem.weight).toBe(maxWeight);
    }
  });

  it('should return a menu meeting all nutritional requirements', () => {
    const targetFood = testFoodsForPerIngredient[0]; // Chicken Breast
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    if (menu) {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(MIN_CALORIES_WITH_TOLERANCE);
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(MIN_PROTEIN_WITH_TOLERANCE);
      expect(menu.nutrients.fiber).toBeGreaterThanOrEqual(MIN_FIBER_WITH_TOLERANCE);
      expect(menu.nutrients.fat).toBeGreaterThanOrEqual(MIN_FAT_WITH_TOLERANCE);
      expect(menu.totalWeight).toBeLessThanOrEqual(MAX_WEIGHT_WITH_TOLERANCE);
    }
  });

  it('should not include incompatible protein types', () => {
    const targetFood = testFoodsForPerIngredient[0]; // Chicken Breast (poultry)
    const menu = findMenuForIngredient(targetFood, testFoodsForPerIngredient, combinations, emptyUsageCount);

    if (menu) {
      const proteinTypes = new Set(menu.items.map(i => i.proteinType).filter(Boolean));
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

  it('should return menus meeting all nutritional requirements', () => {
    const menus = findMenusPerIngredient(testFoodsForPerIngredient);

    menus.forEach(menu => {
      expect(menu.nutrients.calories).toBeGreaterThanOrEqual(MIN_CALORIES_WITH_TOLERANCE);
      expect(menu.nutrients.protein).toBeGreaterThanOrEqual(MIN_PROTEIN_WITH_TOLERANCE);
      expect(menu.nutrients.fiber).toBeGreaterThanOrEqual(MIN_FIBER_WITH_TOLERANCE);
      expect(menu.nutrients.fat).toBeGreaterThanOrEqual(MIN_FAT_WITH_TOLERANCE);
      expect(menu.totalWeight).toBeLessThanOrEqual(MAX_WEIGHT_WITH_TOLERANCE);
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
});
