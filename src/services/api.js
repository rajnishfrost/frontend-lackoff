import { visitInfo } from '../lib/track';

const API_URL = import.meta.env.VITE_API_URL || '/api';

// Helper function to get auth headers
const getAuthHeaders = () => {
  const user = JSON.parse(localStorage.getItem('user'));
  return {
    'Content-Type': 'application/json',
    ...(user?.token && { Authorization: `Bearer ${user.token}` }),
  };
};

// Auth API calls
export const authAPI = {
  // Signup
  signup: async (userData) => {
    const response = await fetch(`${API_URL}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Signup failed');
    }

    return data;
  },

  // Login
  login: async (credentials) => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    const data = await response.json();

    if (!response.ok) {
      // Pass needsVerification flag through the error
      if (data.needsVerification) {
        const err = new Error(data.message || 'Login failed');
        err.needsVerification = true;
        err.email = data.email;
        throw err;
      }
      throw new Error(data.message || 'Login failed');
    }

    return data;
  },

  // Google Auth
  googleAuth: async (credential, signup_platform) => {
    const response = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ credential, signup_platform, visit: visitInfo() }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Google authentication failed');
    }

    return data;
  },

  // Verify email
  verifyEmail: async (token) => {
    const response = await fetch(`${API_URL}/auth/verify-email/${token}`, {
      method: 'GET',
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Email verification failed');
    }

    return data;
  },

  // Resend verification email
  resendVerification: async (email) => {
    const response = await fetch(`${API_URL}/auth/resend-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to resend verification email');
    }

    return data;
  },

  // Get current user
  getMe: async () => {
    const response = await fetch(`${API_URL}/auth/me`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const err = new Error(data.message || 'Failed to fetch user');
      err.status = response.status;
      throw err;
    }

    return data;
  },
};

// User API calls
export const userAPI = {
  // Update profile
  updateProfile: async (profileData) => {
    const response = await fetch(`${API_URL}/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(profileData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to update profile');
    }

    return data;
  },

  // Update password
  updatePassword: async (passwordData) => {
    const response = await fetch(`${API_URL}/users/password`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(passwordData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to update password');
    }

    return data;
  },

  // Delete account
  deleteAccount: async () => {
    const response = await fetch(`${API_URL}/users/profile`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to delete account');
    }

    return data;
  },
};

// Profile photo (shared by every Lackoff app)
export const photoAPI = {
  url: (userId, version) => `${API_URL}/users/${userId}/photo${version ? `?v=${encodeURIComponent(version)}` : ''}`,

  upload: async (blob) => {
    const body = new FormData();
    body.append('photo', blob, 'photo.jpg');
    const { Authorization } = getAuthHeaders();
    const response = await fetch(`${API_URL}/users/profile/photo`, {
      method: 'POST',
      headers: Authorization ? { Authorization } : {},
      body,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Failed to upload photo');
    return data;
  },

  remove: async () => {
    const response = await fetch(`${API_URL}/users/profile/photo`, { method: 'DELETE', headers: getAuthHeaders() });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Failed to remove photo');
    return data;
  },
};

// Country / state / city lists for the address
export const addressAPI = {
  get: async (path) => {
    const response = await fetch(`${API_URL}/address/${path}`);
    if (!response.ok) throw new Error('Failed to load places');
    return response.json();
  },
  countries: () => addressAPI.get('countries'),
  states: (country) => addressAPI.get(`states/${encodeURIComponent(country)}`),
  cities: (country, state) => addressAPI.get(`cities/${encodeURIComponent(country)}/${encodeURIComponent(state)}`),
};

// App API calls
export const appAPI = {
  // Get all apps
  getApps: async () => {
    const response = await fetch(`${API_URL}/apps`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to fetch apps');
    }

    return data;
  },

  // Create app
  createApp: async (appData) => {
    const response = await fetch(`${API_URL}/apps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(appData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to create app');
    }

    return data;
  },
};
