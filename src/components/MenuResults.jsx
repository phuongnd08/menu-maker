import { useState } from 'react'
import * as XLSX from 'xlsx'
import './MenuResults.css'

function MenuResults({ menus, isCalculating, progress, isFromCache, onRecalculate, onClose }) {
  const [isExporting, setIsExporting] = useState(false);
  const hasAnyMenus = menus && menus.length > 0;
  const isLoading = isCalculating && !hasAnyMenus;

  const handleExport = async () => {
    setIsExporting(true);

    // Use setTimeout to allow UI to update before heavy operation
    setTimeout(() => {
      try {
        const workbook = XLSX.utils.book_new();
        const sheetData = [];

        menus.forEach((menu, idx) => {
          // Row 1: Menu name (main ingredient) + food names (pad to 5 items for alignment)
          const menuName = menu.mainIngredient || `Menu ${idx + 1}`;
          const nameRow = [menuName];
          menu.items.forEach(item => {
            nameRow.push(item.name_vi);
          });
          // Pad empty cells to align totals at column 6
          while (nameRow.length < 6) {
            nameRow.push('');
          }
          // Add totals header
          nameRow.push('Calories', 'Protein', 'Fiber', 'Fat');

          // Row 2: Empty + weights (pad to 5 items for alignment)
          const weightRow = [''];
          menu.items.forEach(item => {
            weightRow.push(`${item.weight}g`);
          });
          // Pad empty cells to align totals at column 6
          while (weightRow.length < 6) {
            weightRow.push('');
          }
          // Add totals values
          weightRow.push(menu.nutrients.calories, `${menu.nutrients.protein}g`, `${menu.nutrients.fiber}g`, `${menu.nutrients.fat}g`);

          sheetData.push(nameRow);
          sheetData.push(weightRow);
          sheetData.push([]); // Empty row between menus
        });

        const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

        // Set column widths
        worksheet['!cols'] = [
          { wch: 18 }, // Menu name column (main ingredient)
          { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, // 5 Food columns
          { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 } // Totals (Calories, Protein, Fiber, Fat)
        ];

        XLSX.utils.book_append_sheet(workbook, worksheet, 'Menus');
        XLSX.writeFile(workbook, 'optimized-menus.xlsx');
      } catch (error) {
        console.error('Export failed:', error);
        alert('Export failed: ' + error.message);
      } finally {
        setIsExporting(false);
      }
    }, 100);
  };

  return (
    <div className="menu-results-overlay">
      <div className="menu-results-modal wide">
        <div className="modal-header">
          <h2>Optimized Menus</h2>
          <div className="header-actions">
            {!isCalculating && hasAnyMenus && (
              <button className="export-btn" onClick={handleExport} disabled={isExporting}>
                {isExporting ? (
                  <>
                    <span className="loading-spinner small"></span>
                    Exporting...
                  </>
                ) : (
                  'Export Excel'
                )}
              </button>
            )}
            {!isCalculating && (
              <button className="recalculate-btn" onClick={onRecalculate}>
                Recalculate
              </button>
            )}
            <button className="close-btn" onClick={onClose}>×</button>
          </div>
        </div>
        <p className="modal-subtitle">
          ≤500g | ≥700 kcal | ≥30g protein | ≥10g fiber | ≥15g fat (±10%) | 3-4 ingredients
          {hasAnyMenus && <span className="menu-count-total"> | {menus.length} menus</span>}
        </p>

        {isLoading ? (
          <div className="loading-container">
            <div className="loading-spinner large"></div>
            <p>Đang tính toán... {progress && `(${progress.current}/${progress.total})`}</p>
          </div>
        ) : (
          <div className="menus-grid">
            {menus && menus.map((menu, idx) => (
              <div key={idx} className="menu-card">
                <div className="menu-header">
                  <span className="menu-number">#{idx + 1}</span>
                  <span className="main-ingredient">{menu.mainIngredient}</span>
                  <span className="menu-weight">{menu.totalWeight}g</span>
                </div>

                <div className="menu-items">
                  {menu.items.map((item, i) => (
                    <div key={i} className={`menu-item ${item.name_vi === menu.mainIngredient ? 'highlight' : ''}`}>
                      <span className="item-name">{item.name_vi}</span>
                      <span className="item-weight">{item.weight}g</span>
                    </div>
                  ))}
                </div>

                <div className="menu-nutrients">
                  <div className="nutrient-item">
                    <span className="nutrient-label">Cal</span>
                    <span className="nutrient-value">{menu.nutrients.calories}</span>
                    <span className="nutrient-percent">{Math.round(menu.nutrients.calories / 700 * 100)}%</span>
                  </div>
                  <div className="nutrient-item">
                    <span className="nutrient-label">Protein</span>
                    <span className="nutrient-value">{menu.nutrients.protein}g</span>
                    <span className="nutrient-percent">{Math.round(menu.nutrients.protein / 30 * 100)}%</span>
                  </div>
                  <div className="nutrient-item">
                    <span className="nutrient-label">Fiber</span>
                    <span className="nutrient-value">{menu.nutrients.fiber}g</span>
                    <span className="nutrient-percent">{Math.round(menu.nutrients.fiber / 10 * 100)}%</span>
                  </div>
                  <div className="nutrient-item">
                    <span className="nutrient-label">Fat</span>
                    <span className="nutrient-value">{menu.nutrients.fat}g</span>
                    <span className="nutrient-percent">{Math.round(menu.nutrients.fat / 15 * 100)}%</span>
                  </div>
                </div>
              </div>
            ))}

            {isCalculating && (
              <div className="menu-card loading-card">
                <div className="loading-spinner"></div>
                <p>Đang tính...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default MenuResults
