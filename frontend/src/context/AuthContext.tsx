import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

export interface User {
  id: string;
  username: string;
  email: string;
  balance: number;
  totalSpent?: number;
  totalOrders?: number;
  role: 'USER' | 'ADMIN';
  status: 'active' | 'suspended';
  apiKey: string;
  avatar?: string;
  customAvatar?: string;
  googlePicture?: string;
  twoFactorEnabled?: boolean;
  timezone?: string;
  apiKeyCreatedAt?: string;
  favoriteServices?: string[];
  createdAt?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (login: string, pass: string, twoFactorCode?: string) => Promise<{ user?: User; requires2FA?: boolean }>;
  register: (username: string, email: string, pass: string, otp?: string) => Promise<User>;
  sendSignupOtp: (username: string, email: string, pass: string) => Promise<{ success: boolean; message: string; email: string; deliveryMethod: string }>;
  verifySignupOtp: (email: string, otp: string) => Promise<User>;
  resendSignupOtp: (email: string) => Promise<{ success: boolean; message: string }>;
  loginWithGoogle: (payload: { email?: string; name?: string; picture?: string; credential?: string; accessToken?: string }) => Promise<User>;
  updateAvatar: (avatarDataUrl: string | null) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  favoriteServiceIds: string[];
  isFavoriteService: (serviceId: string) => boolean;
  toggleFavoriteService: (serviceId: string) => Promise<boolean>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
  toasts: ToastMessage[];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('digitalsmm_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [guestFavorites, setGuestFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('digitalsmm_favorite_services');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToasts((prev) => {
      // Avoid duplicate consecutive notifications
      if (prev.length > 0 && prev[prev.length - 1].message === message) {
        return prev;
      }
      const id = Math.random().toString(36).substring(2, 9);
      const next = [...prev, { id, message, type }];
      return next.slice(-3);
    });

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.message !== message));
    }, 4000);
  };

  const refreshProfile = async () => {
    if (!token) return;
    try {
      const data = await api.auth.getProfile();
      if (data.success && data.user) {
        setUser(data.user);
      }
    } catch (err) {
      console.error('Failed to refresh profile:', err);
      // If unauthorized, clear token
      if (token) {
        logout();
      }
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        await refreshProfile();
      }
      setIsLoading(false);
    };
    initAuth();
  }, [token]);

  const login = async (
    loginStr: string,
    pass: string,
    twoFactorCode?: string
  ): Promise<{ user?: User; requires2FA?: boolean }> => {
    const data = await api.auth.login(loginStr, pass, twoFactorCode);

    if (data.requires2FA) {
      return { requires2FA: true };
    }

    if (data.token && data.user) {
      localStorage.setItem('digitalsmm_token', data.token);
      setToken(data.token);
      setUser(data.user);
      showToast(`Welcome back, ${data.user.username}!`, 'success');
      return { user: data.user };
    }
    throw new Error('Authentication failed: Missing user session');
  };

  const register = async (username: string, email: string, pass: string, otp?: string): Promise<User> => {
    const data = await api.auth.register(username, email, pass, otp);
    if (data.token && data.user) {
      localStorage.setItem('digitalsmm_token', data.token);
      setToken(data.token);
      setUser(data.user);
      showToast('Registration successful! Welcome to DigitalSMM.', 'success');
      return data.user;
    }
    throw new Error('Registration failed: Missing user session');
  };

  const sendSignupOtp = async (
    username: string,
    email: string,
    pass: string
  ): Promise<{ success: boolean; message: string; email: string; deliveryMethod: string }> => {
    const data = await api.auth.sendOtp(username, email, pass);
    if (data.success) {
      showToast(data.message || 'Verification code sent to your email', 'info');
      return data;
    }
    throw new Error(data.error || 'Failed to dispatch verification code');
  };

  const verifySignupOtp = async (email: string, otp: string): Promise<User> => {
    const data = await api.auth.verifyOtp(email, otp);
    if (data.token && data.user) {
      localStorage.setItem('digitalsmm_token', data.token);
      setToken(data.token);
      setUser(data.user);
      showToast('Email verified successfully! Welcome to DigitalSMM.', 'success');
      return data.user;
    }
    throw new Error(data.error || 'Verification failed');
  };

  const resendSignupOtp = async (email: string): Promise<{ success: boolean; message: string }> => {
    const data = await api.auth.resendOtp(email);
    if (data.success) {
      showToast(data.message || 'New verification code sent', 'info');
      return data;
    }
    throw new Error(data.error || 'Failed to resend code');
  };

  const loginWithGoogle = async (payload: { email?: string; name?: string; picture?: string; credential?: string; accessToken?: string }): Promise<User> => {
    const data = await api.auth.googleLogin(payload);
    if (data.token && data.user) {
      localStorage.setItem('digitalsmm_token', data.token);
      setToken(data.token);
      setUser(data.user);
      showToast(`Welcome ${data.user.username}! Signed in with Google.`, 'success');
      return data.user;
    }
    throw new Error('Google authentication failed: Missing user session');
  };

  const updateAvatar = async (avatarDataUrl: string | null): Promise<User> => {
    const data = await api.auth.updateAvatar(avatarDataUrl);
    if (data.success && data.user) {
      setUser(data.user);
      showToast(data.message || 'Profile picture updated successfully', 'success');
      return data.user;
    }
    throw new Error(data.error || 'Failed to update profile picture');
  };

  const logout = () => {
    localStorage.removeItem('digitalsmm_token');
    setToken(null);
    setUser(null);
    showToast('Logged out successfully', 'info');
  };

  const favoriteServiceIds = user ? (user.favoriteServices || []) : guestFavorites;

  const isFavoriteService = (serviceId: string): boolean => {
    return favoriteServiceIds.includes(serviceId);
  };

  const toggleFavoriteService = async (serviceId: string): Promise<boolean> => {
    if (!serviceId) return false;
    if (user && token) {
      const prevFavs = user.favoriteServices || [];
      const optimisticIsFav = !prevFavs.includes(serviceId);
      const optimisticFavs = optimisticIsFav
        ? [...prevFavs, serviceId]
        : prevFavs.filter((id) => id !== serviceId);
      setUser({ ...user, favoriteServices: optimisticFavs });
      try {
        const res = await api.auth.toggleFavorite(serviceId);
        if (res?.success) {
          if (res.user) {
            setUser(res.user);
          } else if (Array.isArray(res.favoriteServices)) {
            setUser((curr) => (curr ? { ...curr, favoriteServices: res.favoriteServices } : curr));
          }
          showToast(
            res.isFavorite ? 'Added to Favorite Services!' : 'Removed from Favorites',
            res.isFavorite ? 'success' : 'info'
          );
          return Boolean(res.isFavorite);
        }
      } catch (err: any) {
        setUser({ ...user, favoriteServices: prevFavs });
        showToast(err.message || 'Failed to update favorite', 'error');
        return prevFavs.includes(serviceId);
      }
      return optimisticIsFav;
    }

    const exists = guestFavorites.includes(serviceId);
    const next = exists
      ? guestFavorites.filter((id) => id !== serviceId)
      : [...guestFavorites, serviceId];
    setGuestFavorites(next);
    try {
      localStorage.setItem('digitalsmm_favorite_services', JSON.stringify(next));
    } catch {}
    showToast(
      exists ? 'Removed from Favorites' : 'Added to Favorite Services!',
      exists ? 'info' : 'success'
    );
    return !exists;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        sendSignupOtp,
        verifySignupOtp,
        resendSignupOtp,
        loginWithGoogle,
        updateAvatar,
        logout,
        refreshProfile,
        favoriteServiceIds,
        isFavoriteService,
        toggleFavoriteService,
        showToast,
        removeToast,
        toasts,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
