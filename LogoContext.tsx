import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

const DEFAULT_LOGO = 'https://d64gsuwffb70l.cloudfront.net/69c24ef0bb5c4f6f2ff0213d_1774356422324_86a105e6.png';
const STORAGE_KEY = 'zahdip_logo_url';

interface LogoContextType {
  logoUrl: string;
  setLogoUrl: (url: string) => void;
  resetLogo: () => void;
  isDefault: boolean;
  defaultLogoUrl: string;
  savingLogo: boolean;
}

const LogoContext = createContext<LogoContextType>({
  logoUrl: DEFAULT_LOGO,
  setLogoUrl: () => {},
  resetLogo: () => {},
  isDefault: true,
  defaultLogoUrl: DEFAULT_LOGO,
  savingLogo: false,
});

export const useLogoContext = () => useContext(LogoContext);

export const LogoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [logoUrl, setLogoUrlState] = useState<string>(DEFAULT_LOGO);
  const [savingLogo, setSavingLogo] = useState(false);

  // Load logo on mount
  useEffect(() => {
    // First check localStorage for instant load
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      setLogoUrlState(cached);
    }

    // Then try to load from Supabase app_settings
    supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'logo_url')
      .single()
      .then(({ data }) => {
        if (data?.value) {
          setLogoUrlState(data.value);
          localStorage.setItem(STORAGE_KEY, data.value);
        }
      })
      .catch(() => {
        // Table might not exist yet, that's fine
      });
  }, []);

  const setLogoUrl = useCallback(async (url: string) => {
    setSavingLogo(true);
    setLogoUrlState(url);
    localStorage.setItem(STORAGE_KEY, url);

    // Try to persist to Supabase
    try {
      // Upsert into app_settings
      const { error } = await supabase
        .from('app_settings')
        .upsert(
          { key: 'logo_url', value: url, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );

      if (error) {
        // If table doesn't exist, try to create it first
        console.log('Logo saved to localStorage (app_settings table may not exist yet)');
      }
    } catch {
      // Fallback: just use localStorage
    }
    setSavingLogo(false);
  }, []);

  const resetLogo = useCallback(async () => {
    setSavingLogo(true);
    setLogoUrlState(DEFAULT_LOGO);
    localStorage.setItem(STORAGE_KEY, DEFAULT_LOGO);

    try {
      await supabase
        .from('app_settings')
        .upsert(
          { key: 'logo_url', value: DEFAULT_LOGO, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
    } catch {}
    setSavingLogo(false);
  }, []);

  const isDefault = logoUrl === DEFAULT_LOGO;

  return (
    <LogoContext.Provider
      value={{
        logoUrl,
        setLogoUrl,
        resetLogo,
        isDefault,
        defaultLogoUrl: DEFAULT_LOGO,
        savingLogo,
      }}
    >
      {children}
    </LogoContext.Provider>
  );
};
