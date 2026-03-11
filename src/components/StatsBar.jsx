import './StatsBar.css'

function StatsBar({ foods }) {
  const totalFoods = foods.length
  const avgCalories = foods.length > 0
    ? Math.round(foods.reduce((sum, f) => sum + f.calories, 0) / foods.length)
    : 0
  const avgProtein = foods.length > 0
    ? (foods.reduce((sum, f) => sum + f.protein, 0) / foods.length).toFixed(1)
    : 0
  const categories = new Set(foods.map(f => f.category)).size

  return (
    <div className="stats-bar">
      <div className="stat-card">
        <div className="stat-number">{totalFoods}</div>
        <div className="stat-label">Total Foods</div>
      </div>
      <div className="stat-card">
        <div className="stat-number">{avgCalories}</div>
        <div className="stat-label">Avg Calories</div>
      </div>
      <div className="stat-card">
        <div className="stat-number">{avgProtein}g</div>
        <div className="stat-label">Avg Protein</div>
      </div>
      <div className="stat-card">
        <div className="stat-number">{categories}</div>
        <div className="stat-label">Categories</div>
      </div>
    </div>
  )
}

export default StatsBar
