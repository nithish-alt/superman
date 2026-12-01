import React from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck, X } from 'lucide-react';

interface RoleSwitcherModalProps {
  onClose: () => void;
}

/**
 * Institutional roles are enforced server-side via Firebase Authentication and
 * Cloud Firestore security rules and cannot be switched client-side.
 */
export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({ onClose }) => {
  const { userRole, currentUser } = useApp();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span className="text-sm font-bold text-white">Verified Institutional Role</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs text-slate-300">
          <p>
            Signed in as <strong className="text-white">{currentUser?.fullName || 'Verified User'}</strong> with authoritative role{' '}
            <strong className="text-amber-300">{userRole}</strong>.
          </p>
          <p className="text-slate-400 leading-relaxed">
            Roles are verified by Firebase Authentication and Cloud Firestore rules. To access a different institutional role, sign out and authenticate with that account.
          </p>
        </div>

        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-medium text-xs transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
