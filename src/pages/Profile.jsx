import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PLATFORMS, PLATFORM_NAMES } from '../config/platformConfig';
import { addressAPI, photoAPI } from '../services/api';
import './Profile.css';

// ?return=<url> from another Lackoff app (e.g. My Habits settings): the Back button
// goes there. Only the apps' own origins are accepted, so it can't be used to
// send people to other sites.
const resolveReturn = (value) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    const app = Object.values(PLATFORMS).find(
      (p) => p.isExternal && new URL(p.redirectUrl).origin === url.origin
    );
    return app ? { url: url.toString(), origin: url.origin, name: PLATFORM_NAMES[app.key] } : null;
  } catch {
    return null;
  }
};

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

const formFromUser = (user) => ({
  name: user?.name || '',
  email: user?.email || '',
  gender: user?.gender || '',
  dateOfBirth: toDateInput(user?.dateOfBirth),
  phone: user?.phone || '',
  bio: user?.bio || '',
  links: user?.links?.length ? user.links : [''],
  countryCode: user?.address?.countryCode || '',
  stateCode: user?.address?.stateCode || '',
  city: user?.address?.city || '',
  street: user?.address?.street || '',
  currentPassword: '',
  newPassword: '',
});

/** Square-crop the middle of an image and shrink it to 512px JPEG. */
const toSquareJpeg = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.min(512, side);
      canvas
        .getContext('2d')
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not read that image'))), 'image/jpeg', 0.9);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image'));
    };
    img.src = url;
  });

const GENDERS = [
  ['', 'Prefer not to say'],
  ['male', 'Male'],
  ['female', 'Female'],
  ['other', 'Other'],
];

const Profile = () => {
  const { user, updateProfile, updatePassword, mergeUser, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = resolveReturn(searchParams.get('return'));
  const loginRedirect = `/profile${returnTo ? `?return=${encodeURIComponent(returnTo.url)}` : ''}`;

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState(() => formFromUser(user));
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const fileInput = useRef(null);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      navigate(`/login?platform=lackoff&redirect=${encodeURIComponent(loginRedirect)}`, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, loginRedirect]);

  // Keep the form in step with the account while not editing.
  const [syncedUser, setSyncedUser] = useState(user);
  if (!isEditing && user !== syncedUser) {
    setSyncedUser(user);
    setFormData(formFromUser(user));
  }

  // Place lists load when editing starts / a country or state is picked.
  useEffect(() => {
    if (!isEditing || countries.length) return;
    addressAPI.countries().then(setCountries).catch(() => {});
  }, [isEditing, countries.length]);

  useEffect(() => {
    if (!isEditing || !formData.countryCode) return undefined;
    let alive = true;
    addressAPI.states(formData.countryCode).then((list) => alive && setStates(list)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [isEditing, formData.countryCode]);

  useEffect(() => {
    if (!isEditing || !formData.countryCode || !formData.stateCode) return undefined;
    let alive = true;
    addressAPI
      .cities(formData.countryCode, formData.stateCode)
      .then((list) => alive && setCities(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isEditing, formData.countryCode, formData.stateCode]);

  const set = (patch) => {
    setFormData((f) => ({ ...f, ...patch }));
    setError('');
    setSuccess('');
  };
  const handleChange = (e) => set({ [e.target.name]: e.target.value });

  const setLink = (i, value) => set({ links: formData.links.map((l, j) => (j === i ? value : l)) });
  const addLink = () => set({ links: [...formData.links, ''] });
  const removeLink = (i) => set({ links: formData.links.filter((_, j) => j !== i).length ? formData.links.filter((_, j) => j !== i) : [''] });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    const country = countries.find((c) => c.code === formData.countryCode);
    const state = states.find((s) => s.code === formData.stateCode);
    const profileResult = await updateProfile({
      name: formData.name,
      email: formData.email,
      gender: formData.gender,
      dateOfBirth: formData.dateOfBirth || null,
      phone: formData.phone,
      bio: formData.bio,
      links: formData.links.map((l) => l.trim()).filter(Boolean).map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`)),
      address: {
        countryCode: formData.countryCode,
        country: country?.name || (formData.countryCode ? user?.address?.country : '') || '',
        stateCode: formData.stateCode,
        state: state?.name || (formData.stateCode ? user?.address?.state : '') || '',
        city: formData.city,
        street: formData.street,
      },
    });

    if (!profileResult.success) {
      setError(profileResult.error);
      setLoading(false);
      return;
    }

    if (formData.currentPassword || formData.newPassword) {
      const passwordResult = await updatePassword({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
      });
      if (!passwordResult.success) {
        setError(passwordResult.error);
        setLoading(false);
        return;
      }
    }

    setLoading(false);
    setSuccess('Profile updated');
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData(formFromUser(user));
    setError('');
    setSuccess('');
  };

  const choosePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setError('');
    setSuccess('');
    try {
      mergeUser(await photoAPI.upload(await toSquareJpeg(file)));
      setSuccess('Photo updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setError('');
    setSuccess('');
    try {
      mergeUser(await photoAPI.remove());
      setSuccess('Photo removed');
    } catch (err) {
      setError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  // Back to the app that opened this page: browser history when we came straight
  // from it (instant, keeps history clean), otherwise load its page.
  const goBack = () => {
    if (!returnTo) return navigate('/');
    if (document.referrer.startsWith(returnTo.origin) && window.history.length > 1) window.history.back();
    else window.location.assign(returnTo.url);
  };

  // Blank until the session is confirmed (no flash of an empty form).
  if (isLoading || !isAuthenticated) return <div className="profile-page" aria-busy="true" />;

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : 'U';
  const place = [user?.address?.city, user?.address?.state, user?.address?.country].filter(Boolean).join(', ');

  return (
    <div className="profile-page">
      <div className="profile-container">
        <div className="profile-header">
          <button className="back-btn" onClick={goBack}>
            ← {returnTo ? `Back to ${returnTo.name}` : 'Back'}
          </button>
          <h1>Settings</h1>
        </div>

        <div className="profile-avatar">
          <div className="avatar-circle">
            {user?.hasPhoto ? <img src={photoAPI.url(user._id, user.profileUpdatedAt)} alt="" /> : initial}
          </div>
          <div className="photo-actions">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choosePhoto} />
            <button type="button" className="chip-btn" onClick={() => fileInput.current?.click()} disabled={photoBusy}>
              {photoBusy ? 'Saving…' : user?.hasPhoto ? 'Change photo' : 'Add photo'}
            </button>
            {user?.hasPhoto && (
              <button type="button" className="chip-btn chip-btn--quiet" onClick={removePhoto} disabled={photoBusy}>
                Remove
              </button>
            )}
          </div>
          <p className="profile-note">Your photo and details are used across all Lackoff apps.</p>
        </div>

        <form onSubmit={handleSubmit} className="profile-form">
          <div className="form-section">
            <h2>Personal Information</h2>

            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} disabled={!isEditing} required />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} disabled={!isEditing} required />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="gender">Gender</label>
                <select id="gender" name="gender" value={formData.gender} onChange={handleChange} disabled={!isEditing}>
                  {GENDERS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="dateOfBirth">Date of birth</label>
                <input
                  type="date"
                  id="dateOfBirth"
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={handleChange}
                  disabled={!isEditing}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="phone">Phone</label>
              <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleChange} disabled={!isEditing} placeholder={isEditing ? 'Optional' : ''} />
            </div>

            <div className="form-group">
              <label htmlFor="bio">Bio</label>
              <textarea
                id="bio"
                name="bio"
                rows={3}
                maxLength={500}
                value={formData.bio}
                onChange={handleChange}
                disabled={!isEditing}
                placeholder={isEditing ? 'A few words about yourself' : ''}
              />
            </div>
          </div>

          <div className="form-section">
            <h2>Address</h2>
            {!isEditing ? (
              <p className="profile-readonly">{[formData.street, place].filter(Boolean).join(', ') || 'Not added'}</p>
            ) : (
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="countryCode">Country</label>
                    <select
                      id="countryCode"
                      value={formData.countryCode}
                      onChange={(e) => {
                        setStates([]);
                        setCities([]);
                        set({ countryCode: e.target.value, stateCode: '', city: '' });
                      }}
                    >
                      <option value="">Select country</option>
                      {countries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="stateCode">State</label>
                    <select
                      id="stateCode"
                      value={formData.stateCode}
                      disabled={!formData.countryCode}
                      onChange={(e) => {
                        setCities([]);
                        set({ stateCode: e.target.value, city: '' });
                      }}
                    >
                      <option value="">Select state</option>
                      {states.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="city">City</label>
                    <select id="city" name="city" value={formData.city} disabled={!formData.stateCode} onChange={handleChange}>
                      <option value="">Select city</option>
                      {formData.city && !cities.includes(formData.city) && <option value={formData.city}>{formData.city}</option>}
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="street">Street / area</label>
                    <input type="text" id="street" name="street" value={formData.street} onChange={handleChange} />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="form-section">
            <h2>Links</h2>
            {!isEditing ? (
              user?.links?.length ? (
                <ul className="profile-links">
                  {user.links.map((l) => (
                    <li key={l}>
                      <a href={l} target="_blank" rel="noopener noreferrer">
                        {l.replace(/^https?:\/\//, '')}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="profile-readonly">Not added</p>
              )
            ) : (
              <>
                {formData.links.map((l, i) => (
                  <div className="link-row" key={i}>
                    <input type="url" value={l} onChange={(e) => setLink(i, e.target.value)} placeholder="https://example.com" aria-label={`Link ${i + 1}`} />
                    <button type="button" className="chip-btn chip-btn--quiet" onClick={() => removeLink(i)} aria-label={`Remove link ${i + 1}`}>
                      ✕
                    </button>
                  </div>
                ))}
                {formData.links.length < 10 && (
                  <button type="button" className="chip-btn chip-btn--quiet" onClick={addLink}>
                    + Add link
                  </button>
                )}
              </>
            )}
          </div>

          {isEditing && (
            <div className="form-section">
              <h2>Change Password</h2>

              <div className="form-group">
                <label htmlFor="currentPassword">Current Password</label>
                <input
                  type="password"
                  id="currentPassword"
                  name="currentPassword"
                  value={formData.currentPassword}
                  onChange={handleChange}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                />
              </div>

              <div className="form-group">
                <label htmlFor="newPassword">New Password</label>
                <input
                  type="password"
                  id="newPassword"
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleChange}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                />
              </div>
            </div>
          )}

          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}

          <div className="form-actions">
            {!isEditing ? (
              <button type="button" onClick={() => setIsEditing(true)} className="edit-btn">
                Edit Profile
              </button>
            ) : (
              <>
                <button type="button" onClick={handleCancel} className="cancel-btn" disabled={loading}>
                  Cancel
                </button>
                <button type="submit" className="save-btn" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default Profile;
