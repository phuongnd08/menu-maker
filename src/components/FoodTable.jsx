import { categoryMeta } from '../data/nutrients'
import './FoodTable.css'

function FoodTable({ foods, onSort, sortBy }) {
  const columns = [
    { key: 'name', label: 'Food Name' },
    { key: 'calories', label: 'Calories' },
    { key: 'protein', label: 'Protein (g)' },
    { key: 'fiber', label: 'Fiber (g)' },
    { key: 'fat', label: 'Fat (g)' },
    { key: 'category', label: 'Category' },
  ]

  return (
    <div className="table-container">
      <table className="food-table">
        <thead>
          <tr>
            {columns.map(col => (
              <th
                key={col.key}
                onClick={() => onSort(col.key)}
                className={`sortable ${sortBy === col.key ? 'sorted' : ''}`}
              >
                {col.label}
                {sortBy === col.key && <span className="sort-indicator"> ▼</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {foods.map((food, index) => (
            <tr key={`${food.name_en}-${index}`}>
              <td>{food.name_vi} / {food.name_en}</td>
              <td>{food.calories}</td>
              <td>{food.protein}</td>
              <td>{food.fiber}</td>
              <td>{food.fat}</td>
              <td>{categoryMeta[food.category]?.name || food.category}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default FoodTable
