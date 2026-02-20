import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, userAPI } from '../services/api';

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
    // Check if user is logged in (from localStorage)
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (credentials) => {
    try {
      setError(null);
      setIsLoading(true);
      const data = await authAPI.login(credentials);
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

  const value = {
    user,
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
