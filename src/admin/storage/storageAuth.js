import { envUrl } from '../../config/envUrl';

// The Storage admin screens were moved here from the Storage app. They talk to
// the Storage API with the Lackoff session token: Storage asks Lackoff who the
// user is, and lets Lackoff super admins through.
export const STORAGE_API_URL = import.meta.env.VITE_STORAGE_API_URL || 'https://api.storage.lackoff.com/api';
export const STORAGE_APP_URL = envUrl('https://storage.lackoff.com');

export const getLackoffToken = () => {
  try {
    return JSON.parse(localStorage.getItem('user'))?.token || null;
  } catch {
    return null;
  }
};

const getAuthHeaders = () => ({ Authorization: `Bearer ${getLackoffToken()}` });

// Same shape as the Storage app's useAuth(), so the moved screens work unchanged.
export const useAuth = () => ({ API_URL: STORAGE_API_URL, getAuthHeaders });
