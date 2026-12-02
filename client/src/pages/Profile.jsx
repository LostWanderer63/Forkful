import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { displayName, formatDate } from '../utils';
import Avatar from '../components/Avatar';
import Pagination from '../components/Pagination';
import ActivityItem from '../components/ActivityItem';
import { RecipeGrid } from '../components/RecipeCard';
import { CollectionGrid } from './Collections';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';

const TABS = [
  ['recipes', 'Recipes'],
  ['saved', 'Saved'],
  ['collections', 'Collections'],
  ['activity', 'Activity'],
  ['followers', 'Followers'],
  ['following', 'Following'],
];

export default function Profile() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'recipes';
  const { data: profile, loading, error, setData } = useApi(`/users/${id}`);
  useTitle(profile ? displayName(profile) : 'Profile');

  const isMe = user?.id === Number(id);

  async function toggleFollow() {
    const following = profile.isFollowing;
    try {
      if (following) await api.del(`/users/${id}/follow`);
      else await api.post(`/users/${id}/follow`);
      setData((p) => ({ ...p, isFollowing: !following, followerCount: p.followerCount + (following ? -1 : 1) }));
      toast(following ? `Unfollowed ${profile.username}` : `Following ${profile.username}`);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  if (loading && !profile) return <Loading />;
  if (error) return <div className="container page"><EmptyState title="Cook not found" action="Find cooks" to="/cooks">This account doesn't exist or is no longer active.</EmptyState></div>;

  const counts = { recipes: profile.recipeCount, saved: profile.favoriteCount, followers: profile.followerCount, following: profile.followingCount };

  return (
    <div className="profile">
      <header className="profile-head">
        <div className="container profile-head-inner">
          <Avatar user={profile} size={104} />
          <div className="profile-who">
            <h1>{displayName(profile)}</h1>
            <p className="profile-handle">@{profile.username}{profile.location && <> in {profile.location}</>}</p>
            {profile.bio && <p className="profile-bio">{profile.bio}</p>}
            <p className="profile-since">Cooking on Forkful since {formatDate(profile.createdAt)}</p>
          </div>
          <div className="profile-cta">
            {isMe ? (
              <Link to="/settings" className="btn btn-outline-light">Edit profile</Link>
            ) : user ? (
              <button type="button" className={`btn ${profile.isFollowing ? 'btn-outline-light' : 'btn-accent'}`} onClick={toggleFollow} aria-pressed={profile.isFollowing}>
                {profile.isFollowing ? 'Following' : 'Follow'}
              </button>
            ) : (
              <Link to="/login" state={{ from: `/users/${id}` }} className="btn btn-accent">Log in to follow</Link>
            )}
            {profile.followsYou && !isMe && <span className="follows-you">Follows you</span>}
          </div>
        </div>
      </header>

      <div className="container">
        <nav className="tabs" aria-label="Profile sections">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" className={tab === key ? 'on' : ''} aria-current={tab === key ? 'page' : undefined} onClick={() => setParams(key === 'recipes' ? {} : { tab: key })}>
              {label}{counts[key] !== undefined && <span className="tab-count">{counts[key]}</span>}
            </button>
          ))}
        </nav>
        <ProfileTab key={tab} tab={tab} userId={id} isMe={isMe} name={profile.username} />
      </div>
    </div>
  );
}

function ProfileTab({ tab, userId, isMe, name }) {
  const [page, setPage] = useState(1);
  const paths = {
    recipes: `/users/${userId}/recipes`,
    saved: `/users/${userId}/favorites`,
    collections: `/users/${userId}/collections`,
    activity: `/users/${userId}/activity`,
    followers: `/users/${userId}/followers`,
    following: `/users/${userId}/following`,
  };
  const { data, pagination, loading, error } = useApi(paths[tab], tab === 'collections' ? {} : { page, limit: 12 });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorMessage error={error} />;

  if (!data?.length) {
    const empty = {
      recipes: isMe ? ['You haven\'t shared a recipe yet', 'Share a recipe', '/recipes/new'] : [`${name} hasn't shared a recipe yet`],
      saved: isMe ? ['Nothing saved yet', 'Browse recipes', '/'] : [`${name} hasn't saved any recipes`],
      collections: isMe ? ['No collections yet', 'Go to collections', '/collections'] : [`${name} has no public collections`],
      activity: ['No activity yet'],
      followers: ['No followers yet'],
      following: isMe ? ['You aren\'t following anyone', 'Find cooks', '/cooks'] : [`${name} isn't following anyone`],
    }[tab];
    return <EmptyState title={empty[0]} action={empty[1]} to={empty[2]} />;
  }

  return (
    <div className="tab-panel">
      {(tab === 'recipes' || tab === 'saved') && <RecipeGrid recipes={data} showAuthor={tab === 'saved'} />}
      {tab === 'collections' && <CollectionGrid collections={data} />}
      {tab === 'activity' && <ul className="activity-list">{data.map((a) => <ActivityItem key={a.id} activity={a} />)}</ul>}
      {(tab === 'followers' || tab === 'following') && <PeopleList people={data} />}
      <Pagination pagination={pagination} onChange={setPage} />
    </div>
  );
}

export function PeopleList({ people }) {
  return (
    <ul className="people">
      {people.map((p) => (
        <li key={p.id}>
          <Link to={`/users/${p.id}`} className="person">
            <Avatar user={p} size={52} />
            <span>
              <strong>{displayName(p)}</strong>
              <span className="muted small">@{p.username}</span>
              {p.bio && <span className="person-bio">{p.bio}</span>}
              {p.recipeCount !== undefined && <span className="muted small">{p.recipeCount} recipes, {p.followerCount} followers</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
