import React from 'react';
import { AuthModal } from './AuthModal';

interface LoginScreenProps {
  onSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  return <AuthModal embedded isOpen onSuccess={onSuccess} />;
};
