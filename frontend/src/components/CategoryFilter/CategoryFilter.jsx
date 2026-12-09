import './CategoryFilter.scss'

const categories = ['All', 'Technology', 'Design', 'Lifestyle', 'Culture', 'Productivity']

function CategoryFilter({ selectedCategory, onCategoryChange }) {
  return (
    <div className="category-filter" role="group" aria-label="Filter stories by category">
      {categories.map((category) => (
        <button
          className={selectedCategory === category ? 'category-filter__button active' : 'category-filter__button'}
          type="button"
          key={category}
          aria-pressed={selectedCategory === category}
          onClick={() => onCategoryChange(category)}
        >
          {category}
        </button>
      ))}
    </div>
  )
}

export default CategoryFilter
