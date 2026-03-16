import express from 'express';
import cors from 'cors';
import fs from 'fs';
import { findOptimalMenus, findMenuForIngredient, generateCombinations, MIN_INGREDIENTS, MAX_INGREDIENTS } from './menuOptimizer.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Cache file path
const CACHE_FILE = './server/menu-cache.json';

// Load cache from file on startup
function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = fs.readFileSync(CACHE_FILE, 'utf-8');
      console.log('Loaded menu cache from file');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Failed to load cache:', error.message);
  }
  return null;
}

// Save cache to file
function saveCache(cache) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    console.log('Saved menu cache to file');
  } catch (error) {
    console.error('Failed to save cache:', error.message);
  }
}

// Cache for calculated menus
let menuCache = loadCache();

// Nutrients data
const nutrientsData = {
  grains_starches: [
    { name_vi: "Yến mạch khô", name_en: "Oats (dry)", calories: 389, protein: 16.9, fiber: 10.6, fat: 6.9, source: "USDA" },
    { name_vi: "Cơm trắng", name_en: "White Rice (cooked)", calories: 130, protein: 2.7, fiber: 0.4, fat: 0.3, source: "USDA" },
    { name_vi: "Khoai lang", name_en: "Sweet Potato (cooked)", calories: 76, protein: 1.4, fiber: 2.5, fat: 0.1, source: "USDA" },
    { name_vi: "Khoai tây", name_en: "Potato (boiled)", calories: 86, protein: 1.7, fiber: 2.0, fat: 0.1, source: "USDA" },
    { name_vi: "Bắp/Ngô", name_en: "Corn (cooked)", calories: 96, protein: 3.4, fiber: 2.0, fat: 1.4, source: "USDA" },
    { name_vi: "Bún Tươi", name_en: "Rice Noodles (cooked)", calories: 108, protein: 1.8, fiber: 0.4, fat: 0.2, source: "USDA" },
  ],
  proteins: [
    // Protein powder
    { name_vi: "Bột protein Amway", name_en: "Amway Protein Powder", calories: 370, protein: 80, fiber: 0, fat: 5, source: "Nutrilite", proteinType: "powder" },
    // Tofu
    { name_vi: "Đậu hũ", name_en: "Firm Tofu", calories: 145, protein: 17.3, fiber: 2.3, fat: 8.7, source: "USDA", proteinType: "tofu" },
    // Meat (Thịt)
    { name_vi: "Thịt bò nạc", name_en: "Lean Beef (cooked)", calories: 174, protein: 27.3, fiber: 0, fat: 6.4, source: "USDA", proteinType: "meat" },
    { name_vi: "Thịt bò xay", name_en: "Ground Beef (cooked)", calories: 250, protein: 26.0, fiber: 0, fat: 15.0, source: "USDA", proteinType: "meat" },
    { name_vi: "Thịt bò bắp", name_en: "Beef Shank (cooked)", calories: 201, protein: 33.0, fiber: 0, fat: 7.0, source: "USDA", proteinType: "meat" },
    { name_vi: "Thịt heo thăn", name_en: "Pork Loin (cooked)", calories: 192, protein: 26.5, fiber: 0, fat: 8.8, source: "USDA", proteinType: "meat" },
    { name_vi: "Thịt heo nạc", name_en: "Lean Pork (cooked)", calories: 143, protein: 26.0, fiber: 0, fat: 3.5, source: "USDA", proteinType: "meat" },
    { name_vi: "Thịt heo xay", name_en: "Ground Pork (cooked)", calories: 263, protein: 27.0, fiber: 0, fat: 17.0, source: "USDA", proteinType: "meat" },
    { name_vi: "Sườn heo", name_en: "Pork Ribs (cooked)", calories: 277, protein: 24.0, fiber: 0, fat: 20.0, source: "USDA", proteinType: "meat" },
    { name_vi: "Ba chỉ heo", name_en: "Pork Belly (cooked)", calories: 518, protein: 9.3, fiber: 0, fat: 53.0, source: "USDA", proteinType: "meat" },
    // Poultry (Gia cầm)
    { name_vi: "Ức gà", name_en: "Chicken Breast (cooked)", calories: 165, protein: 31.0, fiber: 0, fat: 3.6, source: "USDA", proteinType: "poultry" },
    { name_vi: "Đùi gà", name_en: "Chicken Thigh (cooked)", calories: 209, protein: 26.0, fiber: 0, fat: 10.9, source: "USDA", proteinType: "poultry" },
    { name_vi: "Cánh gà", name_en: "Chicken Wing (cooked)", calories: 203, protein: 30.5, fiber: 0, fat: 8.1, source: "USDA", proteinType: "poultry" },
    { name_vi: "Thịt gà xay", name_en: "Ground Chicken (cooked)", calories: 167, protein: 20.0, fiber: 0, fat: 9.3, source: "USDA", proteinType: "poultry" },
    { name_vi: "Thịt vịt", name_en: "Duck Meat (cooked)", calories: 201, protein: 23.5, fiber: 0, fat: 11.2, source: "USDA", proteinType: "poultry" },
    { name_vi: "Ức vịt", name_en: "Duck Breast (cooked)", calories: 140, protein: 27.0, fiber: 0, fat: 2.5, source: "USDA", proteinType: "poultry" },
    { name_vi: "Đùi vịt", name_en: "Duck Leg (cooked)", calories: 217, protein: 22.0, fiber: 0, fat: 14.0, source: "USDA", proteinType: "poultry" },
    { name_vi: "Trứng gà luộc", name_en: "Boiled Chicken Egg", calories: 155, protein: 12.7, fiber: 0, fat: 10.7, source: "USDA", proteinType: "poultry" },
    { name_vi: "Trứng vịt luộc", name_en: "Boiled Duck Egg", calories: 185, protein: 13.0, fiber: 0, fat: 14.0, source: "USDA", proteinType: "poultry" },
    { name_vi: "Trứng cút luộc", name_en: "Boiled Quail Egg", calories: 158, protein: 13.0, fiber: 0, fat: 11.0, source: "USDA", proteinType: "poultry" },
    // Seafood (Hải sản)
    { name_vi: "Cá rô phi", name_en: "Tilapia (cooked)", calories: 128, protein: 26.2, fiber: 0, fat: 2.7, source: "USDA", proteinType: "seafood" },
    { name_vi: "Tôm", name_en: "Shrimp (cooked)", calories: 119, protein: 23.0, fiber: 0, fat: 2.0, source: "USDA", proteinType: "seafood" },
    { name_vi: "Mực/Chả mực", name_en: "Squid (cooked)", calories: 92, protein: 15.6, fiber: 0, fat: 1.4, source: "USDA", proteinType: "seafood" },
    { name_vi: "Cá hồi", name_en: "Salmon (cooked)", calories: 208, protein: 20.0, fiber: 0, fat: 13.0, source: "USDA", proteinType: "seafood" },
    { name_vi: "Cá hố", name_en: "Hairtail/Cutlassfish (cooked)", calories: 124, protein: 18.0, fiber: 0, fat: 5.0, source: "USDA", proteinType: "seafood" },
    { name_vi: "Cá thu", name_en: "Mackerel (cooked)", calories: 205, protein: 19.0, fiber: 0, fat: 14.0, source: "USDA", proteinType: "seafood" },
    { name_vi: "Cá nục", name_en: "Round Scad (cooked)", calories: 127, protein: 22.0, fiber: 0, fat: 4.0, source: "USDA", proteinType: "seafood" },
    { name_vi: "Chả cá", name_en: "Fish Cake (fried)", calories: 143, protein: 13.0, fiber: 0, fat: 7.5, source: "USDA", proteinType: "seafood" },
  ],
  legumes: [
    { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", calories: 139, protein: 9.7, fiber: 10.0, fat: 0.4, source: "USDA", proteinType: "legumes" },
    { name_vi: "Đậu tây đỏ", name_en: "Red Kidney Beans (cooked)", calories: 127, protein: 9.0, fiber: 7.5, fat: 0.5, source: "USDA", proteinType: "legumes" },
    { name_vi: "Đậu cove xanh", name_en: "Green Beans (cooked)", calories: 35, protein: 1.9, fiber: 3.4, fat: 0.3, source: "USDA", proteinType: "legumes" },
  ],
  nuts_seeds: [
    { name_vi: "Hạnh nhân", name_en: "Almonds (raw)", calories: 579, protein: 21.2, fiber: 12.5, fat: 49.9, source: "USDA" },
    { name_vi: "Đậu phộng", name_en: "Peanuts (roasted)", calories: 567, protein: 25.8, fiber: 8.5, fat: 49.2, source: "USDA" },
    { name_vi: "Hạt điều", name_en: "Cashews (roasted)", calories: 553, protein: 18.2, fiber: 3.3, fat: 43.9, source: "USDA" },
  ],
  vegetables: [
    { name_vi: "Rau muống", name_en: "Water Spinach", calories: 19, protein: 2.6, fiber: 2.1, fat: 0.2, source: "USDA" },
    { name_vi: "Mồng tơi", name_en: "Malabar Spinach", calories: 23, protein: 3.0, fiber: 2.0, fat: 1.0, source: "USDA" },
    { name_vi: "Cải thìa", name_en: "Bok Choy", calories: 13, protein: 1.5, fiber: 1.0, fat: 0.2, source: "USDA" },
    { name_vi: "Giá đỗ", name_en: "Mung Bean Sprouts", calories: 30, protein: 3.0, fiber: 1.8, fat: 0.2, source: "USDA" },
    { name_vi: "Bắp cải", name_en: "Cabbage (cooked)", calories: 23, protein: 1.3, fiber: 2.5, fat: 0.1, source: "USDA" },
    { name_vi: "Khổ qua", name_en: "Bitter Melon", calories: 17, protein: 1.0, fiber: 2.8, fat: 0.2, source: "USDA" },
    { name_vi: "Su su", name_en: "Chayote", calories: 19, protein: 0.8, fiber: 1.7, fat: 0.1, source: "USDA" },
    { name_vi: "Đậu đũa", name_en: "Yardlong Beans", calories: 47, protein: 2.5, fiber: 2.5, fat: 0.1, source: "USDA" },
    { name_vi: "Cà rốt", name_en: "Carrot (cooked)", calories: 35, protein: 0.9, fiber: 2.8, fat: 0.2, source: "USDA" },
    { name_vi: "Nấm kim châm", name_en: "Enoki Mushroom", calories: 37, protein: 2.7, fiber: 2.7, fat: 0.3, source: "USDA" },
    { name_vi: "Nấm rơm", name_en: "Straw Mushroom", calories: 32, protein: 3.6, fiber: 2.5, fat: 0.5, source: "USDA" },
    { name_vi: "Nấm mèo", name_en: "Wood Ear Mushroom", calories: 38, protein: 0.5, fiber: 5.8, fat: 0.04, source: "USDA" },
    { name_vi: "Nấm hương", name_en: "Shiitake Mushroom", calories: 34, protein: 2.2, fiber: 2.5, fat: 0.5, source: "USDA" },
    { name_vi: "Dưa leo", name_en: "Cucumber", calories: 15, protein: 0.7, fiber: 0.5, fat: 0.1, source: "USDA" },
    { name_vi: "Xà lách", name_en: "Lettuce", calories: 15, protein: 1.4, fiber: 1.3, fat: 0.2, source: "USDA" },
    { name_vi: "Bí đỏ", name_en: "Pumpkin (cooked)", calories: 26, protein: 1.0, fiber: 0.5, fat: 0.1, source: "USDA" },
    { name_vi: "Cải chân vịt", name_en: "Spinach (cooked)", calories: 23, protein: 2.9, fiber: 2.4, fat: 0.3, source: "USDA" },
    { name_vi: "Cải ngọt", name_en: "Choy Sum (cooked)", calories: 12, protein: 1.2, fiber: 1.0, fat: 0.2, source: "USDA" },
    { name_vi: "Cần tây", name_en: "Celery", calories: 14, protein: 0.7, fiber: 1.6, fat: 0.2, source: "USDA" },
  ],
  fruits: [
    { name_vi: "Chuối", name_en: "Banana", calories: 89, protein: 1.1, fiber: 2.6, fat: 0.3, source: "USDA" },
    { name_vi: "Bơ", name_en: "Avocado", calories: 160, protein: 2.0, fiber: 6.7, fat: 14.7, source: "USDA" },
    { name_vi: "Dừa (cơm dừa)", name_en: "Coconut Meat", calories: 354, protein: 3.3, fiber: 9.0, fat: 33.5, source: "USDA" },
    { name_vi: "Xoài", name_en: "Mango", calories: 60, protein: 0.8, fiber: 1.6, fat: 0.4, source: "USDA" },
    { name_vi: "Dưa hấu", name_en: "Watermelon", calories: 30, protein: 0.6, fiber: 0.4, fat: 0.2, source: "USDA" },
    { name_vi: "Thanh long", name_en: "Dragon Fruit", calories: 50, protein: 1.1, fiber: 3.0, fat: 0.4, source: "USDA" },
    { name_vi: "Dưa gang", name_en: "Melon", calories: 34, protein: 0.8, fiber: 0.9, fat: 0.2, source: "USDA" },
    { name_vi: "Mít tươi", name_en: "Jackfruit (fresh)", calories: 95, protein: 1.7, fiber: 1.5, fat: 0.6, source: "USDA" },
  ],
  oils: [
    { name_vi: "Dầu dừa", name_en: "Coconut Oil", calories: 862, protein: 0, fiber: 0, fat: 100, source: "USDA" },
    { name_vi: "Dầu olive", name_en: "Olive Oil", calories: 884, protein: 0, fiber: 0, fat: 100, source: "USDA" },
    { name_vi: "Dầu mè", name_en: "Sesame Oil", calories: 884, protein: 0, fiber: 0, fat: 100, source: "USDA" },
  ],
  sweeteners: [
    { name_vi: "Mật ong", name_en: "Honey", calories: 304, protein: 0.3, fiber: 0.2, fat: 0, source: "USDA" },
  ],
};

function getAllFoods() {
  const foods = [];
  Object.entries(nutrientsData).forEach(([category, items]) => {
    items.forEach(item => {
      foods.push({ ...item, category });
    });
  });
  return foods;
}

// Predefined smoothie menus (50% nutrition, max 300g)
function getSmoothieMenus() {
  return [
    // With protein powder variations
    {
      mainIngredient: "Sinh tố + Protein (đủ)",
      totalWeight: 230,
      items: [
        { name_vi: "Bột protein Amway", name_en: "Amway Protein Powder", weight: 10, category: "proteins" },
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 50, category: "legumes" },
        { name_vi: "Cần tây", name_en: "Celery", weight: 50, category: "vegetables" },
        { name_vi: "Bí đỏ", name_en: "Pumpkin (cooked)", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 20, category: "oils" },
      ],
      nutrients: { calories: 348, protein: 14.3, fiber: 7.4, fat: 21 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố + Protein (ko bí)",
      totalWeight: 180,
      items: [
        { name_vi: "Bột protein Amway", name_en: "Amway Protein Powder", weight: 10, category: "proteins" },
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 50, category: "legumes" },
        { name_vi: "Cần tây", name_en: "Celery", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 20, category: "oils" },
      ],
      nutrients: { calories: 335, protein: 13.8, fiber: 7.1, fat: 21 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố + Protein (ko cần)",
      totalWeight: 180,
      items: [
        { name_vi: "Bột protein Amway", name_en: "Amway Protein Powder", weight: 10, category: "proteins" },
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 50, category: "legumes" },
        { name_vi: "Bí đỏ", name_en: "Pumpkin (cooked)", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 20, category: "oils" },
      ],
      nutrients: { calories: 341, protein: 13.9, fiber: 6.6, fat: 20.9 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố + Protein (cơ bản)",
      totalWeight: 140,
      items: [
        { name_vi: "Bột protein Amway", name_en: "Amway Protein Powder", weight: 20, category: "proteins" },
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 50, category: "legumes" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 20, category: "oils" },
      ],
      nutrients: { calories: 365, protein: 21.4, fiber: 6.3, fat: 21.4 },
      score: 1,
      menuType: 'smoothie',
    },
    // Natural variations (no protein powder)
    {
      mainIngredient: "Sinh tố tự nhiên (đủ)",
      totalWeight: 290,
      items: [
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 130, category: "legumes" },
        { name_vi: "Cần tây", name_en: "Celery", weight: 50, category: "vegetables" },
        { name_vi: "Bí đỏ", name_en: "Pumpkin (cooked)", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 10, category: "oils" },
      ],
      nutrients: { calories: 334, protein: 14, fiber: 15.4, fat: 10.8 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố tự nhiên (ko bí)",
      totalWeight: 240,
      items: [
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 130, category: "legumes" },
        { name_vi: "Cần tây", name_en: "Celery", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 10, category: "oils" },
      ],
      nutrients: { calories: 321, protein: 13.5, fiber: 15.1, fat: 10.8 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố tự nhiên (ko cần)",
      totalWeight: 240,
      items: [
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 130, category: "legumes" },
        { name_vi: "Bí đỏ", name_en: "Pumpkin (cooked)", weight: 50, category: "vegetables" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 10, category: "oils" },
      ],
      nutrients: { calories: 327, protein: 13.7, fiber: 14.6, fat: 10.7 },
      score: 1,
      menuType: 'smoothie',
    },
    {
      mainIngredient: "Sinh tố tự nhiên (cơ bản)",
      totalWeight: 200,
      items: [
        { name_vi: "Đậu trắng", name_en: "White Beans (cooked)", weight: 140, category: "legumes" },
        { name_vi: "Chuối", name_en: "Banana", weight: 50, category: "fruits" },
        { name_vi: "Dầu olive", name_en: "Olive Oil", weight: 10, category: "oils" },
      ],
      nutrients: { calories: 328, protein: 14.1, fiber: 15.3, fat: 10.7 },
      score: 1,
      menuType: 'smoothie',
    },
  ];
}

// API endpoint - streams menus per ingredient using SSE
app.get('/api/optimize-menu-stream', (req, res) => {
  const forceRecalculate = req.query.force === 'true';

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const allFoods = getAllFoods();

  // Send init with total food count
  res.write(`data: ${JSON.stringify({ type: 'init', totalFoods: allFoods.length })}\n\n`);

  // If cache exists and not forcing recalculate, return cached results immediately
  if (menuCache && Array.isArray(menuCache) && !forceRecalculate) {
    console.log('Returning cached menus...');
    res.write(`data: ${JSON.stringify({ type: 'allMenus', menus: menuCache, fromCache: true })}\n\n`);
    res.write(`data: ${JSON.stringify({ type: 'done', fromCache: true })}\n\n`);
    res.end();
    return;
  }

  console.log('Calculating optimized menus in 3 phases...');
  const startTime = Date.now();

  const combinations = generateCombinations(allFoods, MIN_INGREDIENTS, MAX_INGREDIENTS);

  // Track ingredient usage for diversity (separate for each menu type)
  const ingredientUsageCount = new Map();

  // Initialize cache
  menuCache = [];

  // Phase 1: Send smoothie menus (predefined)
  console.log('Phase 1: Smoothie menus (50% nutrition, max 300g)');
  res.write(`data: ${JSON.stringify({ type: 'phase', phase: 'smoothie', name: 'Sinh tố (50%)' })}\n\n`);
  const smoothies = getSmoothieMenus();
  smoothies.forEach((smoothie) => {
    menuCache.push(smoothie);
    res.write(`data: ${JSON.stringify({ type: 'menu', menu: smoothie, index: menuCache.length - 1 })}\n\n`);
  });

  // Phase 2 & 3: Calculate concentrated and normal menus
  const phases = [
    { menuType: 'concentrated', name: 'Cô đặc (150%)' },
    { menuType: 'normal', name: 'Bình thường (100%)' },
  ];

  let phaseIndex = 0;
  let foodIndex = 0;

  const processNextPhase = () => {
    if (phaseIndex >= phases.length) {
      // All done - save cache
      saveCache(menuCache);
      res.write(`data: ${JSON.stringify({ type: 'done', totalMenus: menuCache.length })}\n\n`);
      console.log(`Calculation completed in ${Date.now() - startTime}ms, ${menuCache.length} menus found`);
      res.end();
      return;
    }

    const currentPhase = phases[phaseIndex];
    console.log(`Phase ${phaseIndex + 2}: ${currentPhase.name}`);
    res.write(`data: ${JSON.stringify({ type: 'phase', phase: currentPhase.menuType, name: currentPhase.name })}\n\n`);

    // Reset ingredient usage for this phase
    ingredientUsageCount.clear();
    foodIndex = 0;

    processNextFood();
  };

  const processNextFood = () => {
    if (foodIndex >= allFoods.length) {
      // Move to next phase
      phaseIndex++;
      setImmediate(processNextPhase);
      return;
    }

    const currentPhase = phases[phaseIndex];
    const targetFood = allFoods[foodIndex];

    // Calculate menu for this ingredient with the current menu type
    const menu = findMenuForIngredient(targetFood, allFoods, combinations, ingredientUsageCount, currentPhase.menuType);

    if (menu) {
      menuCache.push(menu);

      // Update ingredient usage counts
      for (const item of menu.items) {
        const count = ingredientUsageCount.get(item.name_en) || 0;
        ingredientUsageCount.set(item.name_en, count + 1);
      }

      // Send the menu
      res.write(`data: ${JSON.stringify({ type: 'menu', menu, index: menuCache.length - 1 })}\n\n`);
    }

    foodIndex++;
    // Use setImmediate to allow other operations and prevent blocking
    setImmediate(processNextFood);
  };

  // Start processing from phase 2 (concentrated menus)
  processNextPhase();

  // Handle client disconnect
  req.on('close', () => {
    console.log('Client disconnected from SSE');
  });
});

// API endpoint to clear cache (useful for when food data changes)
app.post('/api/clear-menu-cache', (req, res) => {
  menuCache = null;
  try {
    if (fs.existsSync(CACHE_FILE)) {
      fs.unlinkSync(CACHE_FILE);
    }
  } catch (error) {
    console.error('Failed to delete cache file:', error.message);
  }
  console.log('Menu cache cleared');
  res.json({ success: true, message: 'Cache cleared' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Check if cache exists and return it directly (no SSE)
app.get('/api/menus', (req, res) => {
  if (menuCache && Array.isArray(menuCache) && menuCache.length > 0) {
    res.json({
      menus: menuCache,
      fromCache: true
    });
  } else {
    res.json({ menus: null, fromCache: false });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
