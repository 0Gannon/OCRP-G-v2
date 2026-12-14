import React from 'react';
import { ShieldAlert, CheckCircle2, X, Loader2 } from 'lucide-react';

export interface WorkspaceConfirmAction {
  title: string;
  serviceBadges: string[];
  description: string;
  details: string[];
  confirmLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface WorkspaceConfirmModalProps {
  action: WorkspaceConfirmAction | null;
  isExecuting: boolean;
  onClose: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  action,
  isExecuting,
  onClose,
}) => {
  if (!action) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            action.isDestructive
              ? 'bg-rose-50 border-rose-100'
              : 'bg-slate-50 border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                action.isDestructive
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-teal-100 text-teal-700'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {action.title}
              </h3>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {action.serviceBadges.map((badge) => (
                  <span
                    key={badge}
                    className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isExecuting}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {action.description}
          </p>

          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Changes that will be made in your Google Workspace account:
            </span>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {action.details.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      action.isDestructive ? 'text-rose-500' : 'text-teal-600'
                    }`}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isExecuting}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExecuting}
            onClick={async () => {
              await action.onConfirm();
            }}
            className={`px-5 py-2.5 rounded-xl font-bold text-xs text-white shadow-sm transition-all flex items-center gap-2 disabled:opacity-60 ${
              action.isDestructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {isExecuting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isExecuting
                ? 'Processing...'
                : action.confirmLabel || 'Confirm & Proceed'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
