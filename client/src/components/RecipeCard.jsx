import { Link } from 'react-router-dom';
import Icon from './Icon';
import FavoriteButton from './FavoriteButton';
import RecipeImage from './RecipeImage';
import { Stars } from './Stars';
import { displayName, formatMinutes, labelize } from '../utils';

export function DifficultyMeter({ level }) {
  const steps = { easy: 1, medium: 2, hard: 3 }[level] || 1;
  return (
    <span className="difficulty" title={`${labelize(level)} difficulty`}>
      <span className="difficulty-bars" aria-hidden="true">
        {[1, 2, 3].map((n) => <i key={n} className={n <= steps ? 'on' : ''} />)}
      </span>
      {labelize(level)}
    </span>
  );
}

export default function RecipeCard({ recipe, showAuthor = true }) {
  return (
    <article className={`recipe-card ${recipe.status === 'removed' ? 'is-removed' : ''}`}>
      <div className="recipe-card-media">
        <Link to={`/recipes/${recipe.id}`} tabIndex={-1} aria-hidden="true">
          <RecipeImage recipe={recipe} />
        </Link>
        <FavoriteButton recipe={recipe} compact />
        {recipe.status === 'removed' && <span className="badge badge-danger recipe-card-flag">Removed by admin</span>}
      </div>
      <div className="recipe-card-body">
        <h3 className="recipe-card-title"><Link to={`/recipes/${recipe.id}`}>{recipe.title}</Link></h3>
        <div className="recipe-card-meta">
          <span><Icon name="clock" size={15} /> {formatMinutes(recipe.totalTimeMinutes)}</span>
          <DifficultyMeter level={recipe.difficulty} />
        </div>
        <div className="recipe-card-foot">
          {recipe.ratingCount > 0
            ? <span className="rating-inline"><Stars value={recipe.avgRating} size={13} /> <span>{recipe.ratingCount}</span></span>
            : <span className="muted">No ratings yet</span>}
          {showAuthor && recipe.author && (
            <Link className="recipe-card-author" to={`/users/${recipe.author.id}`}>{displayName(recipe.author)}</Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function RecipeGrid({ recipes, showAuthor }) {
  return (
    <div className="recipe-grid">
      {recipes.map((r) => <RecipeCard key={r.id} recipe={r} showAuthor={showAuthor} />)}
    </div>
  );
}
