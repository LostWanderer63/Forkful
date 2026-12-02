import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import RecipeImage from './RecipeImage';
import { Stars } from './Stars';
import { displayName, timeAgo } from '../utils';

const VERBS = {
  recipe_created: 'shared a new recipe',
  review_created: 'reviewed',
  recipe_favorited: 'saved',
  user_followed: 'started following',
};

export default function ActivityItem({ activity }) {
  const { actor, recipe, review, targetUser, type } = activity;

  return (
    <li className="activity">
      <Link to={`/users/${actor.id}`} className="activity-avatar"><Avatar user={actor} size={40} /></Link>
      <div className="activity-body">
        <p className="activity-line">
          <Link to={`/users/${actor.id}`} className="strong">{displayName(actor)}</Link>{' '}
          {VERBS[type]}{' '}
          {type === 'user_followed' && targetUser && <Link to={`/users/${targetUser.id}`} className="strong">{displayName(targetUser)}</Link>}
          {type !== 'recipe_created' && recipe && <Link to={`/recipes/${recipe.id}`} className="strong">{recipe.title}</Link>}
        </p>
        <time className="muted small" dateTime={activity.createdAt}>{timeAgo(activity.createdAt)}</time>

        {review && (
          <blockquote className="activity-quote">
            <Stars value={review.rating} size={13} />
            {review.comment && <p>{review.comment}</p>}
          </blockquote>
        )}

        {type === 'recipe_created' && recipe && (
          <Link to={`/recipes/${recipe.id}`} className="activity-recipe">
            <RecipeImage recipe={recipe} />
            <span>
              <strong>{recipe.title}</strong>
              {recipe.description && <span className="muted">{recipe.description}</span>}
            </span>
          </Link>
        )}
      </div>
      {type !== 'recipe_created' && recipe && (
        <Link to={`/recipes/${recipe.id}`} className="activity-thumb" tabIndex={-1} aria-hidden="true"><RecipeImage recipe={recipe} /></Link>
      )}
    </li>
  );
}
