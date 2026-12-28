import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, userAPI } from '../services/api';
import { visitInfo } from '../lib/track';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Check if user is logged in (from localStorage), then confirm the saved
    // token is still accepted by the API. An expired token or a deleted account
    // must log the user out here, otherwise the login page keeps bouncing them
    // to an app that rejects the token, and the app bounces them back (loop).
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      setIsLoading(false);
      return;
    }

    let parsed = null;
    try {
      parsed = JSON.parse(storedUser);
    } catch {
      localStorage.removeItem('user');
      setIsLoading(false);
      return;
    }
    setUser(parsed);

    authAPI
      .getMe()
      .then((me) => {
        // Refresh the saved copy (name, email, isSuperAdmin) from the API; keep the token.
        const fresh = { ...parsed, ...me, token: parsed.token };
        localStorage.setItem('user', JSON.stringify(fresh));
        setUser(fresh);
      })
      .catch((err) => {
        // 401: token expired/invalid or user deleted -> drop the session.
        // Anything else (offline, server down) -> keep it; don't log out on a blip.
        if (err.status === 401) {
          localStorage.removeItem('user');
          setUser(null);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  // platform: the app the user is logging in to (saved for analytics).
  const login = async (credentials, platform = 'lackoff') => {
    try {
      setError(null);
      setIsLoading(true);
      const data = await authAPI.login({ ...credentials, platform, visit: visitInfo() });
      setUser(data);
      localStorage.setItem('user', JSON.stringify(data));
      setIsLoading(false);
      return { success: true };
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
      if (err.needsVerification) {
        return { success: false, error: err.message, needsVerification: true, email: err.email };
      }
      return { success: false, error: err.message };
    }
  };

  const signup = async (userData, platform = 'lackoff') => {
    try {
      setError(null);
      setIsLoading(true);

      const signupData = {
        ...userData,
        signup_platform: platform,
        signup_way: 'email',
        visit: visitInfo(),
      };

      const data = await authAPI.signup(signupData);
      setIsLoading(false);

      // Email signup requires verification - don't save user/token
      if (data.needsVerification) {
        return { success: true, needsVerification: true, email: data.email };
      }

      setUser(data);
      localStorage.setItem('user', JSON.stringify(data));
      return { success: true };
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
      return { success: false, error: err.message };
    }
  };

  const googleLogin = async (credential, platform = 'lackoff') => {
    try {
      setError(null);
      setIsLoading(true);
      const data = await authAPI.googleAuth(credential, platform);
      setUser(data);
      localStorage.setItem('user', JSON.stringify(data));
      setIsLoading(false);
      return { success: true };
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
      return { success: false, error: err.message };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
    setError(null);
  };

  const updateProfile = async (updatedData) => {
    try {
      setError(null);
      const data = await userAPI.updateProfile(updatedData);
      const updatedUser = { ...user, ...data };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return { success: true };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  const updatePassword = async (passwordData) => {
    try {
      setError(null);
      await userAPI.updatePassword(passwordData);
      return { success: true };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Merge fresh user fields from the API (e.g. after a photo upload); keeps the token.
  const mergeUser = (data) => {
    setUser((prev) => {
      const next = { ...prev, ...data, token: prev?.token };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  };

  const value = {
    user,
    mergeUser,
    isLoading,
    error,
    login,
    signup,
    googleLogin,
    logout,
    updateProfile,
    updatePassword,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
