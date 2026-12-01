import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/auth';
import { HardwareButton } from './TactileControls';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  onRedirectLogin: () => void;
  onGoLab: () => void;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  onRedirectLogin,
  onGoLab,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="lab-panel p-8 text-center font-mono-tech text-sm opacity-75">
        Verifying session clearance...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="lab-panel max-w-md mx-auto p-6 flex flex-col items-center gap-4 text-center">
        <ShieldAlert className="w-8 h-8 text-[var(--accent-mass)]" />
        <h3 className="font-display text-lg font-bold">Authentication Required</h3>
        <p className="text-sm opacity-75">
          Sign in or activate a Guest Session to access your simulation telemetry records.
        </p>
        <HardwareButton variant="primary" onClick={onRedirectLogin}>
          Go to Login
        </HardwareButton>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="lab-panel max-w-md mx-auto p-6 flex flex-col items-center gap-4 text-center border-[var(--accent-secondary)]">
        <ShieldAlert className="w-8 h-8 text-[var(--accent-secondary)]" />
        <h3 className="font-display text-lg font-bold">Unauthorized Role ({user.role})</h3>
        <p className="text-sm opacity-75">
          This route requires one of the following roles: {allowedRoles.join(', ')}.
        </p>
        <div className="flex gap-2">
          <HardwareButton onClick={onGoLab}>Return to Lab</HardwareButton>
          <HardwareButton variant="primary" onClick={onRedirectLogin}>
            Switch Account
          </HardwareButton>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
