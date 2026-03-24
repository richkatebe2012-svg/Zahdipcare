
import React from 'react';
import AppLayout from '@/components/AppLayout';
import { AppProvider } from '@/contexts/AppContext';
import { LogoProvider } from '@/contexts/LogoContext';

const Index: React.FC = () => {
  return (
    <AppProvider>
      <LogoProvider>
        <AppLayout />
      </LogoProvider>
    </AppProvider>
  );
};

export default Index;
