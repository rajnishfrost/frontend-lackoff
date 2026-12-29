import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { resolvePlatform, PLATFORMS, PLATFORM_NAMES } from '../config/platformConfig';
import { envUrl } from '../config/envUrl';
import GoogleOneTapButton from '../components/GoogleOneTapButton';
import { trackEvent } from '../lib/track';
import '../components/AuthModal.css';
import './LoginPage.css';

// Links come from platformConfig (envUrl): localhost in development, live sites in production.
const APPS = [
  { key: 'myhabits', text: 'Build better habits, one day at a time' },
  { key: 'storage', text: 'Your files, safe in the cloud' },
  { key: 'familytrees', text: 'Map and share your family history' },
].map((app) => ({
  ...app,
  name: PLATFORM_NAMES[app.key],
  url: PLATFORMS[app.key].redirectUrl,
  icon: `/apps/${app.key}.svg`,
}));

const LACKOFF_HOME = envUrl('https://lackoff.com');

// Left side: logo and what Lackoff is. Right side: the form (children).
const AuthLayout = ({ platformKey, children }) => {
  const currentApp = APPS.find((app) => app.key === platformKey) || null;
  const appName = currentApp?.name || null;

  // Logo follows the app the user came from; Lackoff otherwise.
  const logo = currentApp
    ? { src: currentApp.icon, name: currentApp.name, href: currentApp.url }
    : { src: '/lackoff.svg', name: 'Lackoff', href: LACKOFF_HOME };

  return (
    <div className="login-page">
      <a href={envUrl('https://lackoff.com')} className="login-back-btn" aria-label="Back to Lackoff">
        ← <span className="login-back-long">Back to </span>Lackoff
      </a>
      <div className="login-split">
        <aside className="login-brand">
          <a className="login-brand-logo" href={logo.href}>
            <img src={logo.src} alt={`${logo.name} logo`} />
            <span>{logo.name}</span>
            {currentApp && <small>by Lackoff</small>}
          </a>

          <div className="login-brand-body">
            <h1 className="login-brand-title">
              {appName ? <>Log in to continue to <em>{appName}</em></> : 'One account for all your apps'}
            </h1>
            <p className="login-brand-text">
              Sign in once and use every Lackoff app with the same account.
            </p>

            <ul className="login-brand-apps">
              {APPS.map((app) => (
                <li key={app.key}>
                  <a href={app.url} className={app.key === platformKey ? 'is-current' : ''}>
                    <img src={app.icon} alt="" />
                    <div>
                      <strong>{app.name}</strong>
                      <span>{app.text}</span>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <p className="login-brand-foot">© {new Date().getFullYear()} Lackoff</p>
        </aside>

        <main className="login-panel">
          <div className="login-card">{children}</div>
        </main>
      </div>
    </div>
  );
};

const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, signup, googleLogin, logout, isAuthenticated, isLoading: authLoading } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [noAccess, setNoAccess] = useState(false);

  const platformParam = searchParams.get('platform');
  const logoutParam = searchParams.get('logout');
  const redirectParam = searchParams.get('redirect');
  const platformConfig = resolvePlatform(platformParam);

  useEffect(() => {
    // If logout param is present, clear lackoff session and do full reload
    if (logoutParam === 'true') {
      logout();
      // Full reload to clean URL - replaceState doesn't update useSearchParams
      const cleanUrl = `/login?platform=${platformParam || 'lackoff'}`;
      window.location.replace(cleanUrl);
      return;
    }

    // Wait until the saved session has been checked against the API.
    if (authLoading) return;

    if (isAuthenticated) {
      redirectToPlatform();
    }
  }, [isAuthenticated, authLoading, logoutParam]);

  // Safety net against redirect loops: if we've sent the user to the same app
  // 3 times in 30 seconds, the app keeps rejecting the session. Stop, clear it,
  // and show the login form instead of bouncing forever.
  const isRedirectLoop = () => {
    const KEY = `lackoff_redirects_${platformConfig.key}`;
    const now = Date.now();
    const recent = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter((t) => now - t < 30000);
    recent.push(now);
    sessionStorage.setItem(KEY, JSON.stringify(recent));
    if (recent.length >= 3) {
      sessionStorage.removeItem(KEY);
      return true;
    }
    return false;
  };

  const redirectToPlatform = () => {
    if (platformConfig.isExternal && isRedirectLoop()) {
      logout();
      setError('Your session has expired. Please log in again.');
      return;
    }

    if (platformConfig.isExternal) {
      const storedUser = JSON.parse(localStorage.getItem('user'));
      const token = storedUser?.token;
      // The account's role decides which apps it can open (no list = older session, allow).
      if (storedUser && Array.isArray(storedUser.apps) && !storedUser.isSuperAdmin && !storedUser.apps.includes(platformConfig.key)) {
        setNoAccess(true);
        return;
      }
      trackEvent('app_open', { name: platformConfig.key });
      if (token) {
        const url = new URL(platformConfig.redirectUrl);
        url.searchParams.set('token', token);
        if (redirectParam) {
          url.searchParams.set('redirect', redirectParam);
        }
        window.location.href = url.toString();
      } else {
        window.location.href = platformConfig.redirectUrl;
      }
    } else {
      // Lackoff's own pages: honour ?redirect=/path (same-site paths only).
      const safeRedirect = redirectParam && /^\/(?!\/)/.test(redirectParam) ? redirectParam : null;
      const target = safeRedirect || platformConfig.redirectUrl;
      navigate(target, { replace: true });
      // Safety net: if the page has not moved on a second later (seen after a
      // Google sign-in), load the target, so nobody is left on a blank screen.
      // The session is already saved, so the new page opens signed in.
      setTimeout(() => {
        if (window.location.pathname === '/login') window.location.replace(target);
      }, 1000);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setVerificationSent(false);
    setResendMessage('');

    let result;

    if (isLogin) {
      result = await login(
        {
          email: formData.email,
          password: formData.password,
        },
        platformConfig.key
      );
    } else {
      result = await signup(
        {
          name: formData.name,
          email: formData.email,
          password: formData.password,
        },
        platformConfig.signupValue
      );
    }

    setLoading(false);

    if (result.success) {
      if (result.needsVerification) {
        setVerificationSent(true);
        setVerificationEmail(result.email || formData.email);
        return;
      }
      setFormData({ name: '', email: '', password: '' });
      redirectToPlatform();
    } else {
      if (result.needsVerification) {
        setVerificationSent(true);
        setVerificationEmail(result.email || formData.email);
        return;
      }
      setError(result.error || 'Something went wrong');
    }
  };

  const handleResendVerification = async () => {
    setResendLoading(true);
    setResendMessage('');
    setError('');

    try {
      const data = await authAPI.resendVerification(verificationEmail);
      setResendMessage(data.message || 'Verification email sent!');
    } catch (err) {
      setError(err.message || 'Failed to resend verification email');
    }

    setResendLoading(false);
  };

  const handleGoogleSuccess = async (credential) => {
    setLoading(true);
    setError('');

    const result = await googleLogin(credential, platformConfig.signupValue);

    setLoading(false);

    if (result.success) {
      setFormData({ name: '', email: '', password: '' });
      redirectToPlatform();
    } else {
      setError(result.error || 'Google sign-in failed');
    }
  };

  const handleGoogleError = (errorMessage) => {
    setError(errorMessage || 'Google sign-in failed');
  };

  // Verification sent screen
  // A signed-in visitor is redirected straight away: show a blank page while the
  // saved session is checked, instead of flashing the login form.
  const hasSavedSession = !!localStorage.getItem('user') && logoutParam !== 'true';
  if (noAccess) {
    const appName = PLATFORM_NAMES[platformConfig.key];
    return (
      <AuthLayout platformKey={platformConfig.key}>
        <div className="verification-sent">
          <div className="verification-icon">🔒</div>
          <h2>No access to {appName}</h2>
          <p className="verification-text">
            Your account can't open {appName}. Ask a Lackoff admin to give your role access to it.
          </p>
          <button className="submit-btn" onClick={() => navigate('/', { replace: true })}>
            Go to Lackoff
          </button>
          <div className="auth-toggle">
            <p>
              <span onClick={() => { logout(); setNoAccess(false); }}>Use another account</span>
            </p>
          </div>
        </div>
      </AuthLayout>
    );
  }
  if (isAuthenticated || (authLoading && hasSavedSession)) {
    return <div className="auth-redirecting" aria-busy="true" />;
  }

  if (verificationSent) {
    return (
      <AuthLayout platformKey={platformConfig.key}>
          <div className="verification-sent">
            <div className="verification-icon">✉</div>
            <h2>Check your email</h2>
            <p className="verification-text">
              We've sent a verification link to <strong>{verificationEmail}</strong>.
              Please check your inbox and click the link to verify your account.
            </p>
            <p className="verification-hint">
              Didn't receive the email? Check your spam folder or click below to resend.
            </p>

            {resendMessage && <div className="success-message">{resendMessage}</div>}
            {error && <div className="error-message">{error}</div>}

            <button
              className="submit-btn resend-btn"
              onClick={handleResendVerification}
              disabled={resendLoading}
            >
              {resendLoading ? 'Sending...' : 'Resend Verification Email'}
            </button>

            <div className="auth-toggle">
              <p>
                <span onClick={() => { setVerificationSent(false); setIsLogin(true); setError(''); setResendMessage(''); }}>
                  Back to Login
                </span>
              </p>
            </div>
          </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout platformKey={platformConfig.key}>
        <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
        <p className="login-subtitle">
          {isLogin ? 'Log in with your email or Google account.' : 'Sign up with your email or Google account.'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required={!isLogin}
                placeholder="Enter your name"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="Enter your email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="Enter your password"
              minLength="6"
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Please wait...' : isLogin ? 'Login' : 'Sign Up'}
          </button>
        </form>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <GoogleOneTapButton
          onSuccess={handleGoogleSuccess}
          onError={handleGoogleError}
          disabled={loading}
        />

        <div className="auth-toggle">
          <p>
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <span onClick={() => { setIsLogin(!isLogin); setError(''); }}>
              {isLogin ? 'Sign Up' : 'Login'}
            </span>
          </p>
        </div>
    </AuthLayout>
  );
};

export default LoginPage;
