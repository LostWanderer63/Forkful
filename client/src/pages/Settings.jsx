import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldErrors } from '../utils';
import Avatar from '../components/Avatar';
import { Field } from './RecipeForm';

export default function Settings() {
  useTitle('Settings');
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({
    fullName: user.fullName || '', username: user.username, email: user.email, bio: user.bio || '', location: user.location || '',
  });
  const [errors, setErrors] = useState({});
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [uploading, setUploading] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    setErrors({});
    try {
      const { data } = await api.patch('/users/me', profile);
      setUser((u) => ({ ...u, ...data }));
      toast('Profile saved');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast(err.message, 'error');
    }
  }

  async function uploadAvatar(file) {
    if (!file) return;
    const body = new FormData();
    body.append('avatar', file);
    setUploading(true);
    try {
      const { data } = await api.post('/users/me/avatar', body);
      setUser((u) => ({ ...u, avatarUrl: data.avatarUrl }));
      toast('Photo updated');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setPwErrors({});
    try {
      await api.patch('/users/me/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast('Password changed');
    } catch (err) {
      setPwErrors(fieldErrors(err));
      toast(err.message, 'error');
    }
  }

  const set = (field) => (e) => setProfile({ ...profile, [field]: e.target.value });

  return (
    <div className="container page narrow">
      <div className="page-head">
        <h1>Settings</h1>
        <Link to={`/users/${user.id}`} className="btn btn-outline">View my profile</Link>
      </div>

      <section className="panel settings-section">
        <h2>Profile photo</h2>
        <div className="avatar-row">
          <Avatar user={user} size={80} />
          <label className="btn btn-outline">
            {uploading ? 'Uploading…' : 'Upload a new photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => uploadAvatar(e.target.files[0])} />
          </label>
        </div>
      </section>

      <form className="panel settings-section" onSubmit={saveProfile} noValidate>
        <h2>About you</h2>
        <div className="form-grid two">
          <Field label="Full name" error={errors.fullName}><input value={profile.fullName} onChange={set('fullName')} /></Field>
          <Field label="Username" error={errors.username}><input value={profile.username} onChange={set('username')} /></Field>
          <Field label="Email" error={errors.email}><input type="email" value={profile.email} onChange={set('email')} /></Field>
          <Field label="Location" hint="Optional" error={errors.location}><input value={profile.location} onChange={set('location')} /></Field>
        </div>
        <Field label="Bio" hint="Optional" error={errors.bio}>
          <textarea rows={3} maxLength={500} value={profile.bio} onChange={set('bio')} placeholder="What do you like to cook?" />
        </Field>
        <button className="btn btn-primary">Save profile</button>
      </form>

      <form className="panel settings-section" onSubmit={changePassword} noValidate>
        <h2>Password</h2>
        <div className="form-grid two">
          <Field label="Current password" error={pwErrors.currentPassword}>
            <input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
          </Field>
          <Field label="New password" error={pwErrors.newPassword}>
            <input type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} placeholder="At least 8 characters" />
          </Field>
        </div>
        <button className="btn btn-primary" disabled={!passwords.currentPassword || !passwords.newPassword}>Change password</button>
      </form>
    </div>
  );
}
