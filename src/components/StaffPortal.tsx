import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Wrench,
  Calendar,
  MessageSquare,
  Bell,
  Key,
  MapPin,
  Clock,
  CheckCircle2,
  Play,
  Send,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Check,
  AlertTriangle,
  Hand,
  Lock,
  Megaphone,
} from 'lucide-react';
import {
  AppNotification,
  Property,
  ServiceRequest,
  StaffMessage,
  UserProfile,
} from '../types';

interface StaffPortalProps {
  currentUser: UserProfile;
  properties: Property[];
  serviceRequests: ServiceRequest[];
  staffMessages: StaffMessage[];
  notifications: AppNotification[];
  onUpdateWorkStatus: (
    requestId: string,
    workStatus: 'assigned' | 'in_progress' | 'completed'
  ) => Promise<void>;
  onClaimRequest: (requestId: string) => Promise<void>;
  onSendMessage: (content: string, relatedRequestId?: string) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

const CLEANER_QUICK_REPLIES = [
  'Arrived on site — starting checkout turnover now.',
  'Turnover complete! Unit sanitized, fresh linens staged, and welcome kit restocked.',
  'Found minor guest damage / missing items — sending details shortly.',
  'Running 15 minutes behind due to Coastal Hwy traffic; will finish before 3:30 PM.',
];

const MAINT_QUICK_REPLIES = [
  'Arrived on site — diagnosing reported issue now.',
  'Work order completed and verified! Everything is functioning properly.',
  'Need manager approval for replacement parts (estimated over $350).',
  'Smart lock battery replaced & tested with active guest code.',
];

export const StaffPortal: React.FC<StaffPortalProps> = ({
  currentUser,
  properties,
  serviceRequests,
  staffMessages,
  notifications,
  onUpdateWorkStatus,
  onClaimRequest,
  onSendMessage,
  onMarkNotificationRead,
  onMarkAllRead,
}) => {
  const [activeTab, setActiveTab] = useState<
    'tasks' | 'claim' | 'calendar' | 'messaging' | 'notifications'
  >('tasks');
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [portalNotice, setPortalNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [selectedRequestForChat, setSelectedRequestForChat] = useState<string>('');

  // Calendar Month State (defaults to Dec 2026 to match seeded Ocean City schedule)
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // 0-indexed (11 = December)
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const isCleaner = currentUser.role === 'cleaner';
  const staffId = currentUser.staffId || currentUser.id;
  const expectedRequestType = isCleaner ? 'cleaning' : 'maintenance';

  const myTasks = useMemo(() => {
    return serviceRequests.filter(
      (r) =>
        r.assignmentStatus !== 'open_for_claim' &&
        (r.assigneeId === staffId ||
          (r.assigneeEmail &&
            r.assigneeEmail.toLowerCase() === currentUser.email.toLowerCase()))
    );
  }, [serviceRequests, staffId, currentUser.email]);

  const claimableJobs = useMemo(() => {
    return serviceRequests.filter(
      (r) =>
        r.type === expectedRequestType &&
        r.status !== 'completed' &&
        (r.assignmentStatus === 'open_for_claim' || r.workStatus === 'open_for_claim')
    );
  }, [serviceRequests, expectedRequestType]);

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'active') {
      return myTasks.filter((t) => t.status !== 'completed' && t.workStatus !== 'completed');
    }
    if (statusFilter === 'completed') {
      return myTasks.filter((t) => t.status === 'completed' || t.workStatus === 'completed');
    }
    return myTasks;
  }, [myTasks, statusFilter]);

  const myMessages = useMemo(() => {
    return staffMessages.filter((m) => m.staffId === staffId);
  }, [staffMessages, staffId]);

  const myNotifications = useMemo(() => {
    return notifications.filter(
      (n) => n.targetUserId === currentUser.id || n.targetRole === currentUser.role
    );
  }, [notifications, currentUser.id, currentUser.role]);

  const unreadNotifCount = myNotifications.filter((n) => !n.read).length;

  const assignedCount = myTasks.filter(
    (t) => t.status !== 'completed' && t.workStatus !== 'completed'
  ).length;
  const inProgressCount = myTasks.filter((t) => t.workStatus === 'in_progress').length;
  const completedCount = myTasks.filter(
    (t) => t.status === 'completed' || t.workStatus === 'completed'
  ).length;

  const handleStatusChange = async (
    reqId: string,
    nextStatus: 'assigned' | 'in_progress' | 'completed'
  ) => {
    setBusyId(reqId);
    try {
      await onUpdateWorkStatus(reqId, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimJob = async (job: ServiceRequest) => {
    setClaimingId(job.id);
    setPortalNotice(null);
    try {
      await onClaimRequest(job.id);
      setPortalNotice({
        type: 'success',
        text: `You claimed "${job.title}" at ${job.propertyName} (Due ${job.dueDate})! Smart lock access code is now unlocked in My Tasks and added to My Calendar.`,
      });
      setActiveTab('tasks');
      setStatusFilter('active');
    } catch (err) {
      setPortalNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to claim this job.',
      });
    } finally {
      setClaimingId(null);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    await onSendMessage(text, selectedRequestForChat || undefined);
  };

  // Calendar grid helper
  const monthDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { day: number | null; iso?: string }[] = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const mStr = String(calMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ day: d, iso: `${calYear}-${mStr}-${dStr}` });
    }
    return cells;
  }, [calYear, calMonth]);

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const tasksByDate = useMemo(() => {
    const map: Record<string, ServiceRequest[]> = {};
    for (const t of myTasks) {
      if (!map[t.dueDate]) map[t.dueDate] = [];
      map[t.dueDate].push(t);
    }
    return map;
  }, [myTasks]);

  const quickReplies = isCleaner ? CLEANER_QUICK_REPLIES : MAINT_QUICK_REPLIES;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-in fade-in duration-200">
      {/* Staff Portal Header */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-teal-400 shadow-lg"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300 text-[10px] font-bold uppercase tracking-wider">
                {isCleaner ? (
                  <ClipboardCheck className="w-3 h-3" />
                ) : (
                  <Wrench className="w-3 h-3" />
                )}
                <span>
                  {isCleaner ? 'Active Cleaner Portal' : 'Active Maintenance Tech Portal'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
                Welcome back, {currentUser.name}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                {currentUser.specialty || currentUser.title} · {currentUser.phone}
              </p>
            </div>
          </div>

          {/* Quick KPI Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white/10 border border-white/10 rounded-2xl px-4 py-3 text-center">
              <div className="text-2xl font-black text-teal-300">{assignedCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                My Jobs
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('claim')}
              className="bg-violet-500/25 hover:bg-violet-500/35 border border-violet-300/30 rounded-2xl px-4 py-3 text-center transition-colors"
            >
              <div className="text-2xl font-black text-violet-200">{claimableJobs.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-violet-100 font-bold">
                Open to Claim
              </div>
            </button>
            <div className="bg-white/10 border border-white/10 rounded-2xl px-4 py-3 text-center">
              <div className="text-2xl font-black text-amber-300">{inProgressCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                In Progress
              </div>
            </div>
            <div className="bg-white/10 border border-white/10 rounded-2xl px-4 py-3 text-center">
              <div className="text-2xl font-black text-emerald-300">{completedCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                Completed
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {portalNotice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            portalNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {portalNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{portalNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setPortalNotice(null)}
            className="underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Portal Tabs */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex space-x-6 min-w-max">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`pb-3.5 px-1 border-b-2 font-bold text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'tasks'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {isCleaner ? <ClipboardCheck className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
            <span>My Tasks ({assignedCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('claim')}
            className={`pb-3.5 px-1 border-b-2 font-bold text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'claim'
                ? 'border-violet-600 text-violet-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Hand className="w-4 h-4 text-violet-600" />
            <span>Open Jobs to Claim</span>
            {claimableJobs.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-extrabold">
                {claimableJobs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`pb-3.5 px-1 border-b-2 font-bold text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'calendar'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>My Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messaging')}
            className={`pb-3.5 px-1 border-b-2 font-bold text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'messaging'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Operations Messaging ({myMessages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`pb-3.5 px-1 border-b-2 font-bold text-sm flex items-center gap-2 transition-colors ${
              activeTab === 'notifications'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
            {unreadNotifCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                {unreadNotifCount}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: MY TASKS                                                   */}
      {/* ================================================================= */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['active', 'completed', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize border transition-colors ${
                    statusFilter === f
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              Status updates automatically notify Operations HQ in real time.
            </span>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-base text-slate-800">No tasks in this view</h3>
              <p className="text-xs text-slate-500">
                New assignments from the Property Manager will appear here immediately with smart lock access codes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredTasks.map((task) => {
                const prop = properties.find((p) => p.id === task.propertyId);
                const isDone = task.status === 'completed' || task.workStatus === 'completed';
                const isInProgress = task.workStatus === 'in_progress';
                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              task.priority === 'Urgent'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-teal-50 text-teal-800'
                            }`}
                          >
                            {task.priority} Priority
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-800'
                                : isInProgress
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {(task.workStatus || task.status).replace(/_/g, ' ')}
                          </span>
                          {task.claimedAt && (
                            <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold">
                              Claimed
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          {task.dueDate}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-extrabold text-base text-slate-900">
                          {task.propertyName}
                        </h3>
                        <p className="text-xs font-semibold text-teal-700 mt-0.5">{task.title}</p>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {task.description}
                        </p>
                      </div>

                      {/* Property Access Box */}
                      <div className="p-3.5 rounded-2xl bg-slate-900 text-white grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-teal-400" /> Address
                          </span>
                          <span className="font-semibold block mt-0.5">
                            {task.propertyAddress ||
                              (prop ? `${prop.address}, ${prop.city}, ${prop.state}` : 'Ocean City, MD')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Key className="w-3 h-3 text-amber-400" /> Smart Lock Code
                          </span>
                          <span className="font-mono font-black text-base text-amber-300 tracking-wider">
                            {task.doorCode || '4481#'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRequestForChat(task.id);
                          setActiveTab('messaging');
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message HQ</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {!isDone && !isInProgress && (
                          <button
                            type="button"
                            disabled={busyId === task.id}
                            onClick={() => handleStatusChange(task.id, 'in_progress')}
                            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Start Job</span>
                          </button>
                        )}
                        {!isDone && (
                          <button
                            type="button"
                            disabled={busyId === task.id}
                            onClick={() => handleStatusChange(task.id, 'completed')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Complete</span>
                          </button>
                        )}
                        {isDone && (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <Check className="w-4 h-4" /> Completed & Reported
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1B: OPEN JOBS TO CLAIM (JOB BOARD)                            */}
      {/* ================================================================= */}
      {activeTab === 'claim' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-violet-50 to-indigo-50 rounded-3xl border border-violet-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-violet-800">
                <Megaphone className="w-3.5 h-3.5 text-violet-600" />
                Open {isCleaner ? 'Cleaning' : 'Maintenance'} Job Board
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                Claim Available Shifts First-Come, First-Served
              </h3>
              <p className="text-xs text-slate-600">
                These jobs were posted by Property Management for active{' '}
                {isCleaner ? 'cleaners' : 'maintenance technicians'} to claim. Claiming a job immediately adds it to your schedule and unlocks the unit's smart lock code.
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-violet-600 text-white text-xs font-extrabold shrink-0">
              {claimableJobs.length} Open {claimableJobs.length === 1 ? 'Job' : 'Jobs'}
            </span>
          </div>

          {claimableJobs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <Hand className="w-10 h-10 text-violet-400 mx-auto" />
              <h3 className="font-bold text-base text-slate-800">
                No Open {isCleaner ? 'Cleaning' : 'Maintenance'} Jobs Right Now
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                When Property Management lists an open shift for active{' '}
                {isCleaner ? 'cleaners' : 'maintenance techs'} to claim, it will appear here immediately and trigger a notification.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {claimableJobs.map((job) => {
                const prop = properties.find((p) => p.id === job.propertyId);
                return (
                  <div
                    key={job.id}
                    className="bg-white rounded-3xl border border-violet-200 p-5 shadow-2xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold uppercase">
                            Open to Claim
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              job.priority === 'Urgent'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-teal-50 text-teal-800'
                            }`}
                          >
                            {job.priority} Priority
                          </span>
                          {job.source === 'auto_checkout' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Checkout Turnover
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-violet-600" />
                          {job.dueDate}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-extrabold text-base text-slate-900">
                          {job.propertyName}
                        </h3>
                        <p className="text-xs font-semibold text-violet-700 mt-0.5">{job.title}</p>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {job.description}
                        </p>
                      </div>

                      {job.claimNotes && (
                        <div className="p-3 rounded-2xl bg-violet-50 border border-violet-200 text-xs font-semibold text-violet-900">
                          <span className="text-[10px] uppercase tracking-wider font-extrabold text-violet-600 block mb-0.5">
                            Manager Note / Shift Details
                          </span>
                          {job.claimNotes}
                        </div>
                      )}

                      {/* Location & Protected Access Notice */}
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-teal-600" /> Location
                          </span>
                          <span className="font-semibold text-slate-800 block mt-0.5">
                            {job.propertyAddress ||
                              (prop ? `${prop.address}, ${prop.city}, ${prop.state}` : 'Ocean City, MD')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                            <Lock className="w-3 h-3 text-amber-600" /> Smart Lock Code
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 block mt-0.5">
                            Unlocks automatically once claimed
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        First active {isCleaner ? 'cleaner' : 'tech'} to claim gets the job
                      </span>
                      <button
                        type="button"
                        disabled={claimingId === job.id}
                        onClick={() => handleClaimJob(job)}
                        className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <Hand className="w-4 h-4" />
                        <span>{claimingId === job.id ? 'Claiming...' : 'Claim This Job'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MY CALENDAR                                                */}
      {/* ================================================================= */}
      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-slate-900">{monthLabel}</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400 uppercase">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {monthDays.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={idx} className="h-20 rounded-xl bg-slate-50/50" />;
                }
                const dayTasks = tasksByDate[cell.iso] || [];
                const isSelected = selectedDayIso === cell.iso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(cell.iso!)}
                    className={`h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20'
                        : dayTasks.length > 0
                        ? 'border-teal-200 bg-white hover:border-teal-400'
                        : 'border-slate-100 bg-slate-50/60 hover:bg-white'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-700">{cell.day}</span>
                    <div className="space-y-0.5 overflow-hidden">
                      {dayTasks.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold truncate ${
                            t.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.priority === 'Urgent'
                              ? 'bg-rose-500 text-white'
                              : 'bg-teal-600 text-white'
                          }`}
                        >
                          {t.propertyName.split(' ').slice(0, 2).join(' ')}
                        </div>
                      ))}
                      {dayTasks.length > 2 && (
                        <div className="text-[9px] font-bold text-teal-700">
                          +{dayTasks.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Day Detail Panel */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <h4 className="font-extrabold text-base text-slate-900">
              {selectedDayIso ? `Schedule for ${selectedDayIso}` : 'All Upcoming Dates'}
            </h4>

            <div className="space-y-3">
              {(selectedDayIso ? tasksByDate[selectedDayIso] || [] : myTasks).length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  No jobs scheduled for this date.
                </p>
              ) : (
                (selectedDayIso ? tasksByDate[selectedDayIso] || [] : myTasks).map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-teal-700">{t.dueDate}</span>
                      <span className="capitalize text-slate-500">
                        {(t.workStatus || t.status).replace('_', ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-xs text-slate-900">{t.propertyName}</div>
                    <div className="text-[11px] text-slate-600">{t.title}</div>
                    <div className="text-[11px] font-mono text-slate-700 bg-white px-2 py-1 rounded-lg border border-slate-200 inline-block">
                      Door Code: <strong>{t.doorCode || '4481#'}</strong>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: TWO-WAY OPERATIONS MESSAGING + QUICK TEMPLATES             */}
      {/* ================================================================= */}
      {activeTab === 'messaging' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Direct Thread · Operations HQ (Alex Vance)
                </h3>
                <p className="text-xs text-slate-500">
                  Report arrivals, completion status, supplies needed, or urgent property issues.
                </p>
              </div>
              {myTasks.length > 0 && (
                <select
                  value={selectedRequestForChat}
                  onChange={(e) => setSelectedRequestForChat(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
                >
                  <option value="">General Operations</option>
                  {myTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      Re: {t.propertyName} ({t.dueDate})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 h-80 overflow-y-auto space-y-3">
              {myMessages.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">
                  No messages yet. Send an update to Operations HQ below.
                </p>
              ) : (
                myMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs ${
                          isMine
                            ? 'bg-teal-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="text-[10px] font-bold opacity-75 mb-1">
                          {msg.senderName} · {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSendChat} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type an update to Operations HQ..."
                className="flex-1 px-4 py-2.5 rounded-2xl border border-slate-300 text-xs focus:outline-teal-500"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>

          {/* Right: Quick Staff Reply Templates */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-3">
            <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-teal-600" />
              Quick Status Templates
            </h4>
            <p className="text-xs text-slate-500">
              Tap a preset template to pre-fill or send instant updates to Property Management.
            </p>
            <div className="space-y-2">
              {quickReplies.map((reply, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setChatInput(reply)}
                  className="w-full text-left p-3 rounded-2xl bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-xs text-slate-700 transition-colors"
                >
                  {reply}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: NOTIFICATIONS                                              */}
      {/* ================================================================= */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                Assignments & Dispatch Notifications
              </h3>
              <p className="text-xs text-slate-500">
                Real-time alerts when new cleanings, work orders, or HQ messages arrive.
              </p>
            </div>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Mark All Read
              </button>
            )}
          </div>

          {myNotifications.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 p-6 rounded-2xl text-center">
              You're all caught up! No notifications yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    notif.read
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-teal-50/70 border-teal-300 text-slate-900'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-teal-600 shrink-0" />
                      )}
                      {notif.title.includes('URGENT') && (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span className="font-extrabold text-xs">{notif.title}</span>
                    </div>
                    <p className="text-xs">{notif.message}</p>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(notif.id)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
