import { useState } from 'react'
import * as XLSX from 'xlsx'
import './MenuResults.css'

// Menu type labels
const MENU_TYPE_LABELS = {
  smoothie: 'SINH TỐ',
  concentrated: 'CÔ ĐẶC',
  normal: 'CHUẨN',
};

function MenuResults({ menus, isCalculating, progress, isFromCache, onRecalculate, onClose }) {
  const [isExporting, setIsExporting] = useState(false);
  const hasAnyMenus = menus && menus.length > 0;
  const isLoading = isCalculating && !hasAnyMenus;

  // Group menus by type
  const groupedMenus = hasAnyMenus ? {
    smoothie: menus.filter(m => m.menuType === 'smoothie'),
    concentrated: menus.filter(m => m.menuType === 'concentrated'),
    normal: menus.filter(m => m.menuType === 'normal' || !m.menuType),
  } : {};

  const handleExport = async () => {
    setIsExporting(true);

    // Use setTimeout to allow UI to update before heavy operation
    setTimeout(() => {
      try {
        const workbook = XLSX.utils.book_new();
        const sheetData = [];

        // Export by groups
        const groups = [
          { type: 'smoothie', label: 'SINH TỐ' },
          { type: 'concentrated', label: 'CÔ ĐẶC' },
          { type: 'normal', label: 'CHUẨN' },
        ];

        groups.forEach(group => {
          const groupMenus = groupedMenus[group.type] || [];
          if (groupMenus.length === 0) return;

          // Group header
          sheetData.push([`=== ${group.label} ===`]);
          sheetData.push([]);

          groupMenus.forEach((menu) => {
            // Row 1: Menu name (main ingredient) + food names (pad to 6 items for alignment)
            const menuName = menu.mainIngredient || 'Menu';
            const nameRow = [menuName];
            menu.items.forEach(item => {
              nameRow.push(item.name_vi);
            });
            // Pad empty cells to align totals at column 7 (menu can have up to 6 ingredients)
            while (nameRow.length < 7) {
              nameRow.push('');
            }
            // Add totals header
            nameRow.push('Calories', 'Protein', 'Fiber', 'Fat');

            // Row 2: Empty + weights (pad to 6 items for alignment)
            const weightRow = [''];
            menu.items.forEach(item => {
              weightRow.push(`${item.weight}g`);
            });
            // Pad empty cells to align totals at column 7
            while (weightRow.length < 7) {
              weightRow.push('');
            }
            // Add totals values
            weightRow.push(menu.nutrients.calories, `${menu.nutrients.protein}g`, `${menu.nutrients.fiber}g`, `${menu.nutrients.fat}g`);

            sheetData.push(nameRow);
            sheetData.push(weightRow);
            sheetData.push([]); // Empty row between menus
          });

          sheetData.push([]); // Extra empty row between groups
        });

        const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

        // Set column widths (7 food columns + 4 nutrient columns)
        worksheet['!cols'] = [
          { wch: 22 }, // Menu name column (main ingredient)
          { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, // 6 Food columns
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
          <div className="menus-container">
            {['smoothie', 'concentrated', 'normal'].map(type => {
              const typeMenus = groupedMenus[type] || [];
              if (typeMenus.length === 0 && !isCalculating) return null;

              return (
                <div key={type} className="menu-group">
                  <h3 className={`group-title group-${type}`}>
                    {MENU_TYPE_LABELS[type]}
                    <span className="group-count">({typeMenus.length} menu)</span>
                  </h3>
                  <div className="menus-grid">
                    {typeMenus.map((menu, idx) => (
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

                    {isCalculating && type === 'normal' && (
                      <div className="menu-card loading-card">
                        <div className="loading-spinner"></div>
                        <p>Đang tính...</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default MenuResults
