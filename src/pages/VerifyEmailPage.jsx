import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { resolvePlatform, platformFromSignupValue, PLATFORM_NAMES } from '../config/platformConfig';
import './LoginPage.css';

const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login: authLogin } = useAuth();

  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');
  const [userData, setUserData] = useState(null);
  const hasVerified = useRef(false);

  const token = searchParams.get('token');
  const platformParam = searchParams.get('platform');

  // Which app the user signed up from: the link's ?platform=, else what the API says.
  const platform = platformParam
    ? resolvePlatform(platformParam)
    : platformFromSignupValue(userData?.signup_platform) || resolvePlatform(null);
  const platformName = PLATFORM_NAMES[platform.key] || 'Lackoff';

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Invalid verification link. No token found.');
      return;
    }

    if (hasVerified.current) return;
    hasVerified.current = true;

    verifyEmail();
  }, [token]);

  const verifyEmail = async () => {
    try {
      const data = await authAPI.verifyEmail(token);
      setStatus('success');
      setMessage(data.message || 'Email verified successfully!');
      setUserData(data);
    } catch (err) {
      setStatus('error');
      setMessage(err.message || 'Verification failed. The link may be expired.');
    }
  };

  const handleLoginClick = () => {
    if (userData?.token) {
      // Auto-login: save user data to localStorage and redirect
      const user = {
        _id: userData._id,
        name: userData.name,
        email: userData.email,
        token: userData.token,
      };
      localStorage.setItem('user', JSON.stringify(user));

      if (platform.isExternal) {
        // Same hand-off as the login page: the app reads ?token= and signs in.
        const url = new URL(platform.redirectUrl);
        url.searchParams.set('token', userData.token);
        window.location.href = url.toString();
      } else {
        window.location.href = platform.redirectUrl;
      }
    } else {
      navigate(`/login?platform=${platform.key}`);
    }
  };

  return (
    <div className="verify-email-page">
      <div className="verify-card">
        <div className="login-logo" onClick={() => navigate('/')}>
          <img src="/lackoff.svg" alt="Lackoff Logo" className="login-logo-icon" />
          <h1>Lackoff</h1>
        </div>

        {status === 'loading' && (
          <>
            <div className="verify-icon-loading">&#8987;</div>
            <h2>Verifying your email...</h2>
            <p className="verify-text">Please wait while we verify your email address.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="verify-icon-success">&#10003;</div>
            <h2>Email Verified!</h2>
            <p className="verify-text">{message}</p>
            <button className="submit-btn" onClick={handleLoginClick}>
              Continue to {platformName}
            </button>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="verify-icon-error">&#10007;</div>
            <h2>Verification Failed</h2>
            <p className="verify-text">{message}</p>
            <button className="submit-btn" onClick={() => navigate(`/login?platform=${platform.key}`)}>
              Go to Login
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmailPage;
