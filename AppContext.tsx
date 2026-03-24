import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { toast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/supabase';
import type { User, ActiveView, Notification, StaffWhitelist } from '@/types';

interface AppContextType {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  currentUser: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (fullName: string, email: string, phone: string, password: string) => Promise<boolean>;
  logout: () => void;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  notifications: Notification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  allUsers: User[];
  refreshData: () => void;
}

const AppContext = createContext<AppContextType>({} as AppContextType);

export const useAppContext = () => useContext(AppContext);

// Normalize phone number for comparison
function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-\(\)]/g, '').replace(/^0/, '+260');
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const toggleSidebar = () => setSidebarOpen(prev => !prev);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase().trim())
        .eq('is_active', true)
        .single();

      if (error || !data) {
        toast({ title: 'Login Failed', description: 'Invalid credentials or inactive account.', variant: 'destructive' });
        return false;
      }

      // Simple password check (demo: password is "zahdip2026" or user-set password)
      if (password !== 'zahdip2026' && data.password_hash !== password) {
        toast({ title: 'Login Failed', description: 'Invalid password.', variant: 'destructive' });
        return false;
      }

      setCurrentUser(data as User);
      setIsAuthenticated(true);
      // Set default view based on role
      if (data.role === 'client') {
        setActiveView('client-dashboard');
      } else {
        setActiveView('dashboard');
      }
      localStorage.setItem('zahdip_user', JSON.stringify(data));
      toast({ title: 'Welcome!', description: `Logged in as ${data.full_name}` });
      return true;
    } catch (err) {
      toast({ title: 'Error', description: 'Connection error. Please try again.', variant: 'destructive' });
      return false;
    }
  };

  const signup = async (fullName: string, email: string, phone: string, password: string): Promise<boolean> => {
    try {
      // Check if email already exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', email.toLowerCase().trim())
        .single();

      if (existingUser) {
        toast({ title: 'Sign Up Failed', description: 'An account with this email already exists.', variant: 'destructive' });
        return false;
      }

      // Check staff whitelist for auto-classification
      const { data: whitelist } = await supabase
        .from('staff_whitelist')
        .select('*');

      let role = 'client';
      let title = 'Client';
      const normalizedEmail = email.toLowerCase().trim();
      const normalizedPhone = normalizePhone(phone || '');

      if (whitelist) {
        for (const entry of whitelist) {
          const entryEmail = (entry.email || '').toLowerCase().trim();
          const entryPhone = normalizePhone(entry.phone || '');
          
          if (
            (entryEmail && entryEmail === normalizedEmail) ||
            (entryPhone && normalizedPhone && entryPhone === normalizedPhone)
          ) {
            role = entry.role;
            title = entry.title || entry.role.replace('_', ' ');
            break;
          }
        }
      }

      // Create user
      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          full_name: fullName.trim(),
          email: normalizedEmail,
          phone: phone || null,
          role,
          title,
          is_active: true,
          password_hash: password,
        })
        .select()
        .single();

      if (error || !newUser) {
        toast({ title: 'Sign Up Failed', description: 'Could not create account. Please try again.', variant: 'destructive' });
        return false;
      }

      // If client role, also create a client record
      if (role === 'client') {
        await supabase.from('clients').insert({
          full_name: fullName.trim(),
          email: normalizedEmail,
          phone: phone || null,
          milestone: 'registration',
          is_vulnerable: false,
          vulnerability_reasons: [],
          fee_exempt: false,
        });
      }

      setCurrentUser(newUser as User);
      setIsAuthenticated(true);
      if (role === 'client') {
        setActiveView('client-dashboard');
      } else {
        setActiveView('dashboard');
      }
      localStorage.setItem('zahdip_user', JSON.stringify(newUser));
      
      const roleLabel = role === 'client' ? 'Client' : `Staff (${title})`;
      toast({ 
        title: 'Account Created!', 
        description: `Welcome ${fullName}! You've been registered as: ${roleLabel}` 
      });
      return true;
    } catch (err) {
      toast({ title: 'Error', description: 'Connection error. Please try again.', variant: 'destructive' });
      return false;
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    setActiveView('dashboard');
    localStorage.removeItem('zahdip_user');
    toast({ title: 'Logged Out', description: 'You have been signed out.' });
  };

  const markNotificationRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const refreshData = () => setRefreshKey(prev => prev + 1);

  // Load saved user on mount
  useEffect(() => {
    const saved = localStorage.getItem('zahdip_user');
    if (saved) {
      try {
        const user = JSON.parse(saved) as User;
        setCurrentUser(user);
        setIsAuthenticated(true);
        if (user.role === 'client') {
          setActiveView('client-dashboard');
        }
      } catch {}
    }
  }, []);

  // Load notifications when user changes
  useEffect(() => {
    if (currentUser) {
      supabase
        .from('notifications')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false })
        .limit(50)
        .then(({ data }) => {
          if (data) setNotifications(data as Notification[]);
        });
    }
  }, [currentUser, refreshKey]);

  // Load all users
  useEffect(() => {
    supabase
      .from('users')
      .select('*')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data) setAllUsers(data as User[]);
      });
  }, [refreshKey]);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <AppContext.Provider
      value={{
        sidebarOpen,
        toggleSidebar,
        currentUser,
        isAuthenticated,
        login,
        signup,
        logout,
        activeView,
        setActiveView,
        notifications,
        unreadCount,
        markNotificationRead,
        allUsers,
        refreshData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
