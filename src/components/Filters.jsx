import { categoryMeta } from '../data/nutrients'
import './Filters.css'

function Filters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange
}) {
  return (
    <div className="filters">
      <input
        type="text"
        className="search-input"
        placeholder="Search foods..."
        value={search}
        onChange={e => onSearchChange(e.target.value)}
      />

      <select
        className="filter-select"
        value={category}
        onChange={e => onCategoryChange(e.target.value)}
      >
        <option value="all">All Categories</option>
        {categories.map(cat => (
          <option key={cat} value={cat}>
            {categoryMeta[cat]?.name || cat}
          </option>
        ))}
      </select>

      <select
        className="filter-select"
        value={sortBy}
        onChange={e => onSortChange(e.target.value)}
      >
        <option value="name">Sort by Name</option>
        <option value="calories">Sort by Calories</option>
        <option value="protein">Sort by Protein</option>
        <option value="fiber">Sort by Fiber</option>
        <option value="fat">Sort by Fat</option>
      </select>

      <div className="view-toggle">
        <button
          className={`view-btn ${viewMode === 'cards' ? 'active' : ''}`}
          onClick={() => onViewModeChange('cards')}
        >
          Cards
        </button>
        <button
          className={`view-btn ${viewMode === 'table' ? 'active' : ''}`}
          onClick={() => onViewModeChange('table')}
        >
          Table
        </button>
      </div>
    </div>
  )
}

export default Filters
