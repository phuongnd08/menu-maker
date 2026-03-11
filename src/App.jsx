import { useState, useMemo, useEffect } from 'react'
import { getAllFoods, categoryMeta } from './data/nutrients'
import StatsBar from './components/StatsBar'
import Filters from './components/Filters'
import FoodCard from './components/FoodCard'
import FoodTable from './components/FoodTable'
import MenuResults from './components/MenuResults'
import './App.css'

function App() {
  const allFoods = useMemo(() => getAllFoods(), [])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [sortBy, setSortBy] = useState('name')
  const [viewMode, setViewMode] = useState('table')
  const [showMenuResults, setShowMenuResults] = useState(false)
  const [menus, setMenus] = useState([])
  const [isCalculating, setIsCalculating] = useState(false)
  const [progress, setProgress] = useState(null)
  const [isFromCache, setIsFromCache] = useState(false)

  // View menus - load from cache or calculate if no cache
  const handleViewMenus = async () => {
    setShowMenuResults(true)

    // Try to load from cache first
    try {
      const res = await fetch('/api/menus')
      const data = await res.json()

      if (data.menus) {
        // Cache exists, show it
        setMenus(data.menus)
        setIsFromCache(true)
        return
      }
    } catch (err) {
      console.error('Failed to load cached menus:', err)
    }

    // No cache, calculate
    handleRecalculate()
  }

  // Force recalculate menus
  const handleRecalculate = () => {
    setIsCalculating(true)
    setMenus([])
    setProgress(null)
    setIsFromCache(false)

    const eventSource = new EventSource('/api/optimize-menu-stream?force=true')

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data)

      if (data.type === 'init') {
        setProgress({ current: 0, total: data.totalFoods })
      } else if (data.type === 'menu') {
        setMenus(prev => [...prev, data.menu])
        setProgress(prev => prev ? { ...prev, current: data.index + 1 } : null)
      } else if (data.type === 'allMenus') {
        // Cached menus returned all at once
        setMenus(data.menus)
        setIsFromCache(data.fromCache)
      } else if (data.type === 'skip') {
        // Ingredient skipped (no valid menu)
        setProgress(prev => prev ? { ...prev, current: prev.current + 1 } : null)
      } else if (data.type === 'done') {
        setIsCalculating(false)
        setProgress(null)
        setIsFromCache(true)
        eventSource.close()
      }
    }

    eventSource.onerror = (error) => {
      console.error('SSE error:', error)
      setIsCalculating(false)
      setProgress(null)
      eventSource.close()
    }
  }

  const filteredFoods = useMemo(() => {
    let foods = allFoods.filter(food => {
      const searchLower = search.toLowerCase()
      const matchSearch = food.name_vi.toLowerCase().includes(searchLower) ||
                          food.name_en.toLowerCase().includes(searchLower)
      const matchCategory = category === 'all' || food.category === category
      return matchSearch && matchCategory
    })

    foods.sort((a, b) => {
      if (sortBy === 'name') return a.name_vi.localeCompare(b.name_vi)
      if (sortBy === 'category') return a.category.localeCompare(b.category)
      return b[sortBy] - a[sortBy]
    })

    return foods
  }, [allFoods, search, category, sortBy])

  const groupedFoods = useMemo(() => {
    const grouped = {}
    filteredFoods.forEach(food => {
      if (!grouped[food.category]) grouped[food.category] = []
      grouped[food.category].push(food)
    })
    return grouped
  }, [filteredFoods])

  const categories = useMemo(() =>
    [...new Set(allFoods.map(f => f.category))],
    [allFoods]
  )

  return (
    <div className="app">
      <div className="container">
        <h1 className="title">Vietnamese Food Nutrients</h1>
        <p className="subtitle">Nutritional database for meal planning (per 100g)</p>

        <StatsBar foods={filteredFoods} />

        <button
          className="calculate-menu-btn"
          onClick={handleViewMenus}
          disabled={isCalculating}
        >
          View Optimized Menu
        </button>

        <Filters
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          categories={categories}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {viewMode === 'cards' ? (
          <div className="cards-view">
            {Object.entries(groupedFoods).map(([cat, foods]) => (
              <div key={cat} className="category-section">
                <h2 className="category-title">
                  {categoryMeta[cat]?.name || cat}
                </h2>
                <div className="cards-grid">
                  {foods.map((food, index) => (
                    <FoodCard key={`${food.name_en}-${index}`} food={food} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <FoodTable foods={filteredFoods} onSort={setSortBy} sortBy={sortBy} />
        )}
      </div>

      {showMenuResults && (
        <MenuResults
          menus={menus}
          isCalculating={isCalculating}
          progress={progress}
          isFromCache={isFromCache}
          onRecalculate={handleRecalculate}
          onClose={() => setShowMenuResults(false)}
        />
      )}
    </div>
  )
}

export default App
