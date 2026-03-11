import './FoodCard.css'

function FoodCard({ food }) {
  return (
    <div className="food-card">
      <div className="food-name">
        <span className="food-name-vi">{food.name_vi}</span>
        <span className="food-name-en">{food.name_en}</span>
      </div>
      <div className="nutrients-grid">
        <div className="nutrient-item calories">
          <div className="nutrient-value">{food.calories}</div>
          <div className="nutrient-label">Calories</div>
        </div>
        <div className="nutrient-item protein">
          <div className="nutrient-value">{food.protein}g</div>
          <div className="nutrient-label">Protein</div>
        </div>
        <div className="nutrient-item fiber">
          <div className="nutrient-value">{food.fiber}g</div>
          <div className="nutrient-label">Fiber</div>
        </div>
        <div className="nutrient-item fat">
          <div className="nutrient-value">{food.fat}g</div>
          <div className="nutrient-label">Fat</div>
        </div>
      </div>
      <div className="source">{food.source}</div>
    </div>
  )
}

export default FoodCard
