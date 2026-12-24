import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { resolvePlatform } from '../config/platformConfig';
import { envUrl } from '../config/envUrl';
import GoogleOneTapButton from '../components/GoogleOneTapButton';
import '../components/AuthModal.css';
import './LoginPage.css';

const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, signup, googleLogin, logout, isAuthenticated } = useAuth();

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

    if (isAuthenticated) {
      redirectToPlatform();
    }
  }, [isAuthenticated, logoutParam]);

  const redirectToPlatform = () => {
    if (platformConfig.isExternal) {
      const storedUser = JSON.parse(localStorage.getItem('user'));
      const token = storedUser?.token;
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
      navigate(platformConfig.redirectUrl, { replace: true });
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
      result = await login({
        email: formData.email,
        password: formData.password,
      });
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
  if (verificationSent) {
    return (
      <div className="login-page">
        <a href={envUrl('https://lackoff.com')} className="login-back-btn">
          ← Back to Lackoff
        </a>
        <div className="login-card">
          <div className="login-logo" onClick={() => navigate('/')}>
            <img src="/lackoff.svg" alt="Lackoff Logo" className="login-logo-icon" />
            <h1>Lackoff</h1>
          </div>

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
        </div>
      </div>
    );
  }

  return (
    <div className="login-page">
      <a href={envUrl('https://lackoff.com')} className="login-back-btn">
        ← Back to Lackoff
      </a>
      <div className="login-card">
        <div className="login-logo" onClick={() => navigate('/')}>
          <img src="/lackoff.svg" alt="Lackoff Logo" className="login-logo-icon" />
          <h1>Lackoff</h1>
        </div>

        <h2>{isLogin ? 'Login' : 'Sign Up'}</h2>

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
      </div>
    </div>
  );
};

export default LoginPage;
