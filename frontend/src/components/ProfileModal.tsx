import React from 'react';
import { Fingerprint, GraduationCap, History, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { HardwareButton } from './TactileControls';

interface ProfileModalProps {
  onClose: () => void;
  onOpenHistory: () => void;
  onOpenClassrooms: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  onClose,
  onOpenHistory,
  onOpenClassrooms,
}) => {
  const { user, registerPasskey } = useAuth();
  if (!user) return null;

  const isEducator = user.role === 'TEACHER' || user.role === 'ADMIN';
  const badgeColor = isEducator ? '#F59E0B' : '#38BDF8';
  const displayName = user.titlePrefix ? `${user.titlePrefix} ${user.name}` : user.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="My Lab Profile"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="lab-panel w-full max-w-lg p-6 flex flex-col gap-4 border-[var(--accent-primary)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="font-mono-tech text-[10px] px-2 py-0.5 rounded-full uppercase"
              style={{
                backgroundColor: `${badgeColor}20`,
                color: badgeColor,
                border: `1px solid ${badgeColor}60`,
              }}
            >
              {user.role === 'TEACHER' ? 'EDUCATOR' : user.role}
            </span>
            <h3 className="font-display text-xl font-bold mt-1">{displayName}</h3>
            <p className="text-xs opacity-75">{user.email ?? 'Anonymous Guest Session'}</p>
          </div>
          <HardwareButton onClick={onClose} aria-label="Close profile">
            <X className="w-4 h-4" />
          </HardwareButton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-[var(--bg-hardware-deep)]/65 p-3.5 rounded-xl border border-[var(--border-subtle)]">
          <div>
            <div className="opacity-60 font-mono-tech text-[10px] uppercase">Institution</div>
            <div className="font-medium mt-0.5">{user.institution ?? 'Not specified'}</div>
          </div>
          <div>
            <div className="opacity-60 font-mono-tech text-[10px] uppercase">
              {isEducator ? 'Teaching Level' : 'Academic Level'}
            </div>
            <div className="font-medium mt-0.5">
              {(isEducator ? user.teachingLevel : user.academicLevel) ?? 'General'}
            </div>
          </div>
          {isEducator && (
            <div className="sm:col-span-2">
              <div className="opacity-60 font-mono-tech text-[10px] uppercase">Specialization</div>
              <div className="font-medium mt-0.5">{user.department ?? 'Physics & STEM'}</div>
            </div>
          )}
          <div>
            <div className="opacity-60 font-mono-tech text-[10px] uppercase">Class Codes</div>
            <div className="font-mono-tech mt-0.5">
              {[...(user.joinedClassCodes ?? []), ...(user.createdClassCodes ?? [])].join(', ') ||
                'None'}
            </div>
          </div>
          <div>
            <div className="opacity-60 font-mono-tech text-[10px] uppercase">Auth Providers</div>
            <div className="font-mono-tech mt-0.5">
              {user.linkedProviders.length > 0
                ? user.linkedProviders.join(', ')
                : user.authProvider}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-between pt-1">
          <div className="flex gap-2">
            <HardwareButton
              onClick={() => {
                onClose();
                onOpenHistory();
              }}
            >
              <History className="w-3.5 h-3.5" /> Saved States
            </HardwareButton>
            {user.role !== 'GUEST' && (
              <HardwareButton
                onClick={() => {
                  onClose();
                  onOpenClassrooms();
                }}
              >
                <GraduationCap className="w-3.5 h-3.5" />{' '}
                {isEducator ? 'Classroom Hub' : 'Join Class'}
              </HardwareButton>
            )}
          </div>

          {user.role !== 'GUEST' && (
            <HardwareButton variant="primary" onClick={() => void registerPasskey()}>
              <Fingerprint className="w-3.5 h-3.5" /> Add Passkey
            </HardwareButton>
          )}
        </div>
      </div>
    </div>
  );
};
