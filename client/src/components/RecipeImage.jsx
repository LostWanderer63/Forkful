const TILES = ['#d8e5da', '#f3e2b3', '#ead6d0', '#dfe3ee', '#e5e8cf'];

export default function RecipeImage({ recipe, className = '' }) {
  if (recipe.imageUrl) {
    return <img className={`recipe-img ${className}`} src={recipe.imageUrl} alt={recipe.title} loading="lazy" />;
  }
  return (
    <div className={`recipe-img recipe-img-empty ${className}`} style={{ background: TILES[recipe.id % TILES.length] }}>
      <span>{recipe.title}</span>
    </div>
  );
}
