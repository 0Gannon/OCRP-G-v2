import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  UserX,
  ClipboardCheck,
  Wrench,
  Calendar,
  Send,
  Settings,
  Bell,
  Clock,
  Sparkles,
  MessageSquare,
  Sliders,
  Megaphone,
  Hand,
} from 'lucide-react';
import {
  AutomatedMessageTemplate,
  ContactGroup,
  ContactGroupCategory,
  ContactGroupMember,
  ManagerActionTask,
  Property,
  RoutingRule,
  ServiceRequest,
  StaffMessage,
} from '../types';
import { WorkspaceConfirmAction } from './WorkspaceConfirmModal';
import {
  createOperationsGoogleTask,
  sendGmailMessage,
  WorkspaceAuthError,
} from '../services/googleWorkspace';

interface GroupsAndRoutingPanelProps {
  mode: 'operations' | 'groups';
  properties: Property[];
  contactGroups: ContactGroup[];
  onUpdateContactGroups: (groups: ContactGroup[]) => void;
  serviceRequests: ServiceRequest[];
  managerTasks: ManagerActionTask[];
  routingRules: RoutingRule[];
  staffMessages: StaffMessage[];
  messageTemplates: AutomatedMessageTemplate[];
  onAssignRequest: (
    requestId: string,
    member: ContactGroupMember,
    template?: AutomatedMessageTemplate
  ) => Promise<void>;
  onListForClaim: (requestId: string, claimNotes?: string) => Promise<void>;
  onCreateRequest: (payload: {
    type: 'cleaning' | 'maintenance';
    propertyId: string;
    title: string;
    description: string;
    priority: 'Low' | 'Normal' | 'Urgent';
    dueDate: string;
    assigneeMember?: ContactGroupMember;
    dispatchMode?: 'auto' | 'direct_assign' | 'open_for_claim';
    claimNotes?: string;
  }) => Promise<void>;
  onSaveRoutingRules: (rules: RoutingRule[]) => Promise<void>;
  onSendManagerMessage: (
    staffId: string,
    staffName: string,
    staffRole: 'cleaner' | 'maintenance',
    content: string
  ) => Promise<void>;
  googleToken: string | null;
  onTokenExpired: () => void;
  onRequestConfirm: (action: WorkspaceConfirmAction) => void;
  onUpdateServiceRequests: (requests: ServiceRequest[]) => void;
}

const CATEGORY_COLORS: Record<ContactGroupCategory, string> = {
  cleaners: 'bg-teal-50 text-teal-800 border-teal-200',
  maintenance: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  owners: 'bg-amber-50 text-amber-800 border-amber-200',
  guests: 'bg-sky-50 text-sky-800 border-sky-200',
  vendors: 'bg-slate-100 text-slate-800 border-slate-200',
  custom: 'bg-purple-50 text-purple-800 border-purple-200',
};

export const GroupsAndRoutingPanel: React.FC<GroupsAndRoutingPanelProps> = ({
  mode,
  properties,
  contactGroups,
  onUpdateContactGroups,
  serviceRequests,
  managerTasks,
  routingRules,
  staffMessages,
  messageTemplates,
  onAssignRequest,
  onListForClaim,
  onCreateRequest,
  onSaveRoutingRules,
  onSendManagerMessage,
  googleToken,
  onTokenExpired,
  onRequestConfirm,
  onUpdateServiceRequests,
}) => {
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Selected assignee & optional claim note per request row
  const [selectedAssigneeByReq, setSelectedAssigneeByReq] = useState<Record<string, string>>({});
  const [claimNoteByReq, setClaimNoteByReq] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [listingId, setListingId] = useState<string | null>(null);

  // Create & Route Service Request form
  const [newReqType, setNewReqType] = useState<'cleaning' | 'maintenance'>('maintenance');
  const [newReqPropertyId, setNewReqPropertyId] = useState<string>(properties[0]?.id || 'prop-1');
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqDesc, setNewReqDesc] = useState('');
  const [newReqPriority, setNewReqPriority] = useState<'Low' | 'Normal' | 'Urgent'>('Normal');
  const [newReqDueDate, setNewReqDueDate] = useState('2026-12-20');
  const [newReqAssigneeMode, setNewReqAssigneeMode] = useState<string>('auto');
  const [newReqClaimNotes, setNewReqClaimNotes] = useState('');
  const [isSubmittingReq, setIsSubmittingReq] = useState(false);

  // Manager Quick Staff Chat State
  const [chatStaffId, setChatStaffId] = useState<string>('staff-clean-1');
  const [chatText, setChatText] = useState('');

  // Contact Groups State
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    contactGroups[0]?.id || 'grp-cleaners'
  );
  const [showNewGroupForm, setShowNewGroupForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCat, setNewGroupCat] = useState<ContactGroupCategory>('custom');
  const [newGroupDesc, setNewGroupDesc] = useState('');

  // Add Member Form
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberRoleLabel, setMemberRoleLabel] = useState('');
  const [memberSpecialty, setMemberSpecialty] = useState('');

  // Active Cleaners & Active Maintenance Techs derived dynamically from Contact Groups
  const activeCleaners = useMemo(() => {
    return contactGroups
      .filter((g) => g.category === 'cleaners')
      .flatMap((g) => g.members)
      .filter((m) => m.isActive);
  }, [contactGroups]);

  const activeMaintTechs = useMemo(() => {
    return contactGroups
      .filter((g) => g.category === 'maintenance')
      .flatMap((g) => g.members)
      .filter((m) => m.isActive);
  }, [contactGroups]);

  const allFieldStaff = useMemo(() => {
    return [
      ...activeCleaners.map((c) => ({ ...c, staffRole: 'cleaner' as const })),
      ...activeMaintTechs.map((m) => ({ ...m, staffRole: 'maintenance' as const })),
    ];
  }, [activeCleaners, activeMaintTechs]);

  const unassignedRequests = useMemo(
    () =>
      serviceRequests.filter(
        (r) =>
          r.assignmentStatus !== 'open_for_claim' &&
          r.workStatus !== 'open_for_claim' &&
          (r.assignmentStatus === 'unassigned' ||
            r.workStatus === 'pending_assignment' ||
            !r.assigneeId)
      ),
    [serviceRequests]
  );

  const openForClaimRequests = useMemo(
    () =>
      serviceRequests.filter(
        (r) =>
          r.status !== 'completed' &&
          (r.assignmentStatus === 'open_for_claim' || r.workStatus === 'open_for_claim')
      ),
    [serviceRequests]
  );

  const pendingManagerTasks = useMemo(
    () => managerTasks.filter((t) => t.status === 'pending'),
    [managerTasks]
  );

  const selectedGroup =
    contactGroups.find((g) => g.id === selectedGroupId) || contactGroups[0];

  const handleAssignNow = async (req: ServiceRequest) => {
    const pool = req.type === 'cleaning' ? activeCleaners : activeMaintTechs;
    const chosenId = selectedAssigneeByReq[req.id] || pool[0]?.id;
    const member = pool.find((m) => m.id === chosenId || m.linkedStaffId === chosenId);

    if (!member) {
      setNotice({
        type: 'error',
        text: `No active ${req.type === 'cleaning' ? 'cleaners' : 'maintenance techs'} available. Activate a member in Contact Groups first.`,
      });
      return;
    }

    const template = messageTemplates.find((t) =>
      req.type === 'cleaning'
        ? t.trigger === 'cleaner_assignment'
        : req.priority === 'Urgent'
        ? t.trigger === 'maintenance_urgent'
        : t.trigger === 'maintenance_assignment'
    );

    setAssigningId(req.id);
    try {
      await onAssignRequest(req.id, member, template);
      setNotice({
        type: 'success',
        text: `Assigned "${req.title}" to ${member.name}. Notification & dispatch template sent to their Field Staff Portal!`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to assign request.',
      });
    } finally {
      setAssigningId(null);
    }
  };

  const handleListToClaimNow = async (req: ServiceRequest) => {
    setListingId(req.id);
    try {
      const note = claimNoteByReq[req.id]?.trim();
      await onListForClaim(req.id, note || undefined);
      setClaimNoteByReq((prev) => ({ ...prev, [req.id]: '' }));
      setNotice({
        type: 'success',
        text: `Listed "${req.title}" on the Open Job Board! All active ${
          req.type === 'cleaning' ? 'cleaners' : 'maintenance techs'
        } have been notified and can claim it first-come, first-served.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to list job for claim.',
      });
    } finally {
      setListingId(null);
    }
  };

  const handleSyncAssignedToWorkspace = (req: ServiceRequest) => {
    if (!googleToken) {
      setNotice({
        type: 'error',
        text: 'Sign in with Google Workspace in the top bar to push to Google Tasks & Gmail.',
      });
      return;
    }
    if (!req.assigneeEmail) {
      setNotice({ type: 'error', text: 'Assign a cleaner or tech first before syncing.' });
      return;
    }

    onRequestConfirm({
      title: 'Sync Assignment to Google Tasks & Gmail',
      serviceBadges: ['Google Tasks', 'Gmail'],
      description: `Create a Google Task in "OC Rental Pro - ${
        req.type === 'cleaning' ? 'Cleaning' : 'Maintenance'
      } Requests" and email ${req.assigneeName} (${req.assigneeEmail}).`,
      details: [
        `Property: ${req.propertyName}`,
        `Due Date: ${req.dueDate} | Priority: ${req.priority}`,
        `Email Recipient: ${req.assigneeEmail}`,
      ],
      confirmLabel: 'Create Google Task & Send Email',
      onConfirm: async () => {
        try {
          const taskRes = await createOperationsGoogleTask(googleToken, req);
          const gmailRes = await sendGmailMessage(googleToken, {
            to: req.assigneeEmail,
            subject: `[OC Rental Pro ${req.type === 'cleaning' ? 'Cleaning' : 'Maintenance'}] ${req.propertyName} (${req.dueDate})`,
            body: `Hi ${req.assigneeName},\n\nYou have been assigned: ${req.title}\nProperty: ${req.propertyName}\nAddress: ${req.propertyAddress || 'Ocean City, MD'}\nDue Date: ${req.dueDate}\nDoor Code: ${req.doorCode || 'See Portal'}\nDetails: ${req.description}\n\n— OC Rental Pro Operations`,
          });
          onUpdateServiceRequests(
            serviceRequests.map((r) =>
              r.id === req.id
                ? {
                    ...r,
                    googleTaskId: taskRes.taskId,
                    googleTaskListId: taskRes.taskListId,
                    gmailMessageId: gmailRes.id,
                    emailSentAt: new Date().toISOString(),
                  }
                : r
            )
          );
          setNotice({
            type: 'success',
            text: `Synced "${req.title}" to Google Tasks and emailed ${req.assigneeEmail} via Gmail.`,
          });
        } catch (err) {
          if (err instanceof WorkspaceAuthError) onTokenExpired();
          setNotice({
            type: 'error',
            text: err instanceof Error ? err.message : 'Workspace sync failed.',
          });
        }
      },
    });
  };

  const handleSubmitNewRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReqTitle.trim()) return;
    setIsSubmittingReq(true);
    try {
      const pool = newReqType === 'cleaning' ? activeCleaners : activeMaintTechs;
      const isOpenClaim = newReqAssigneeMode === 'open_for_claim';
      const explicitMember =
        newReqAssigneeMode !== 'auto' && !isOpenClaim
          ? pool.find((m) => (m.linkedStaffId || m.id) === newReqAssigneeMode)
          : undefined;

      await onCreateRequest({
        type: newReqType,
        propertyId: newReqPropertyId,
        title: newReqTitle.trim(),
        description:
          newReqDesc.trim() ||
          `Requested ${newReqType} service via OC Rental Pro Operations Routing Engine.`,
        priority: newReqPriority,
        dueDate: newReqDueDate,
        assigneeMember: explicitMember,
        dispatchMode: isOpenClaim
          ? 'open_for_claim'
          : explicitMember
          ? 'direct_assign'
          : 'auto',
        claimNotes: isOpenClaim ? newReqClaimNotes.trim() || undefined : undefined,
      });

      setNewReqTitle('');
      setNewReqDesc('');
      setNewReqClaimNotes('');
      setNotice({
        type: 'success',
        text: isOpenClaim
          ? `Listed "${newReqTitle.trim()}" on the Open Job Board for active ${
              newReqType === 'cleaning' ? 'cleaners' : 'maintenance techs'
            } to claim!`
          : explicitMember
          ? `Dispatched directly to ${explicitMember.name}.`
          : `Request submitted to Automated Routing Engine (${
              newReqPriority === 'Urgent'
                ? 'evaluated urgent routing rule'
                : 'queued for manager dispatch'
            }).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create request.',
      });
    } finally {
      setIsSubmittingReq(false);
    }
  };

  const handleUpdateRule = async (ruleId: string, patch: Partial<RoutingRule>) => {
    const updated = routingRules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r));
    await onSaveRoutingRules(updated);
    setNotice({ type: 'success', text: 'Saved automated routing rule to backend.' });
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const newGroup: ContactGroup = {
      id: `grp-${Date.now().toString(36)}`,
      name: newGroupName.trim(),
      category: newGroupCat,
      description: newGroupDesc.trim() || 'Custom contact & dispatch group.',
      isSystem: false,
      members: [],
      createdAt: new Date().toISOString(),
    };
    onUpdateContactGroups([...contactGroups, newGroup]);
    setSelectedGroupId(newGroup.id);
    setNewGroupName('');
    setNewGroupDesc('');
    setShowNewGroupForm(false);
    setNotice({ type: 'success', text: `Created new group "${newGroup.name}".` });
  };

  const handleDeleteGroup = (groupId: string) => {
    const target = contactGroups.find((g) => g.id === groupId);
    if (!target || target.isSystem) return;
    const next = contactGroups.filter((g) => g.id !== groupId);
    onUpdateContactGroups(next);
    setSelectedGroupId(next[0]?.id || '');
    setNotice({ type: 'success', text: `Deleted custom group "${target.name}".` });
  };

  const handleAddMemberToGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !memberName.trim() || !memberEmail.trim()) return;
    const memberId = `mem-${Date.now().toString(36)}`;
    const newMember: ContactGroupMember = {
      id: memberId,
      name: memberName.trim(),
      email: memberEmail.trim(),
      phone: memberPhone.trim() || '(410) 555-0199',
      roleLabel: memberRoleLabel.trim() || selectedGroup.name,
      specialty: memberSpecialty.trim() || undefined,
      isActive: true,
      linkedStaffId:
        selectedGroup.category === 'cleaners' || selectedGroup.category === 'maintenance'
          ? memberId
          : undefined,
    };
    onUpdateContactGroups(
      contactGroups.map((g) =>
        g.id === selectedGroup.id ? { ...g, members: [...g.members, newMember] } : g
      )
    );
    setMemberName('');
    setMemberEmail('');
    setMemberPhone('');
    setMemberRoleLabel('');
    setMemberSpecialty('');
    setNotice({
      type: 'success',
      text: `Added ${newMember.name} to "${selectedGroup.name}".`,
    });
  };

  const handleToggleMemberActive = (groupId: string, memberId: string) => {
    onUpdateContactGroups(
      contactGroups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: g.members.map((m) =>
                m.id === memberId ? { ...m, isActive: !m.isActive } : m
              ),
            }
          : g
      )
    );
  };

  const handleRemoveMember = (groupId: string, memberId: string) => {
    onUpdateContactGroups(
      contactGroups.map((g) =>
        g.id === groupId
          ? { ...g, members: g.members.filter((m) => m.id !== memberId) }
          : g
      )
    );
  };

  const activeChatStaff =
    allFieldStaff.find((s) => (s.linkedStaffId || s.id) === chatStaffId) || allFieldStaff[0];

  const activeThreadMessages = useMemo(() => {
    const idToMatch = activeChatStaff?.linkedStaffId || activeChatStaff?.id;
    return staffMessages.filter((m) => m.staffId === idToMatch);
  }, [staffMessages, activeChatStaff]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !activeChatStaff) return;
    await onSendManagerMessage(
      activeChatStaff.linkedStaffId || activeChatStaff.id,
      activeChatStaff.name,
      activeChatStaff.staffRole,
      chatText.trim()
    );
    setChatText('');
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 1: OPERATIONS ROUTING, MANAGER ASSIGNMENT QUEUE & STAFF CHAT */}
      {/* ================================================================= */}
      {mode === 'operations' && (
        <div className="space-y-6">
          {/* Manager Assignment Queue for Unassigned Checkout Cleanings & Maintenance */}
          <div className="bg-white rounded-3xl border border-amber-200 shadow-2xs overflow-hidden">
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-6 py-4 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                  <Bell className="w-3.5 h-3.5 text-amber-600" />
                  Property Manager Dispatch Queue ({unassignedRequests.length} Unassigned · {openForClaimRequests.length} Open to Claim)
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  Assign Directly or List on Open Job Board to Claim
                </h3>
                <p className="text-xs text-slate-600">
                  For every checkout cleaning or maintenance task, choose to directly assign a specific active specialist OR post it to the Open Job Board so active cleaners and maintenance techs can claim it.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-900">
                  {activeCleaners.length} Active Cleaners
                </span>
                <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-900">
                  {activeMaintTechs.length} Active Techs
                </span>
                <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-900">
                  {openForClaimRequests.length} Open to Claim
                </span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {unassignedRequests.length === 0 ? (
                <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    No unassigned tasks waiting in your queue! All jobs are either assigned or live on the Open Job Board below.
                  </span>
                </div>
              ) : (
                unassignedRequests.map((req) => {
                  const pool = req.type === 'cleaning' ? activeCleaners : activeMaintTechs;
                  const currentVal =
                    selectedAssigneeByReq[req.id] ||
                    pool[0]?.linkedStaffId ||
                    pool[0]?.id ||
                    '';
                  return (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              req.type === 'cleaning'
                                ? 'bg-teal-100 text-teal-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {req.type === 'cleaning' ? 'Checkout Cleaning' : 'Maintenance'}
                          </span>
                          {req.source === 'auto_checkout' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Auto-Created on Booking
                            </span>
                          )}
                          {req.bookingId && (
                            <span className="text-[11px] font-mono font-bold text-slate-500">
                              Res #{req.bookingId}
                            </span>
                          )}
                          <span className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Due {req.dueDate}
                          </span>
                        </div>
                        <h4 className="font-extrabold text-sm text-slate-900">
                          {req.propertyName} — {req.title}
                        </h4>
                        <p className="text-xs text-slate-600">{req.description}</p>
                      </div>

                      {/* Dual Dispatch Controls: Option 1 Direct Assign | Option 2 List to Claim */}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                        {/* Option A: Direct Assign */}
                        <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-teal-700 mb-1">
                              Option 1 · Direct Assign
                            </span>
                            <select
                              value={currentVal}
                              onChange={(e) =>
                                setSelectedAssigneeByReq((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                            >
                              {pool.length === 0 ? (
                                <option value="">No active members in group</option>
                              ) : (
                                pool.map((member) => (
                                  <option
                                    key={member.id}
                                    value={member.linkedStaffId || member.id}
                                  >
                                    {member.name} ({member.specialty || member.roleLabel})
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <button
                            type="button"
                            disabled={pool.length === 0 || assigningId === req.id || listingId === req.id}
                            onClick={() => handleAssignNow(req)}
                            className="sm:self-end px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0"
                          >
                            <UserCheck className="w-4 h-4" />
                            <span>{assigningId === req.id ? 'Assigning...' : 'Assign & Notify'}</span>
                          </button>
                        </div>

                        {/* Option B: List on Open Job Board to Claim */}
                        <div className="p-3 rounded-xl bg-violet-50/60 border border-violet-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-violet-800 mb-1">
                              Option 2 · Open Job Board (Claimable)
                            </span>
                            <input
                              type="text"
                              value={claimNoteByReq[req.id] || ''}
                              onChange={(e) =>
                                setClaimNoteByReq((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note (e.g., $160 pay · Flexible start)"
                              className="w-full px-2.5 py-2 rounded-lg border border-violet-200 bg-white text-xs text-slate-800"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={listingId === req.id || assigningId === req.id}
                            onClick={() => handleListToClaimNow(req)}
                            className="sm:self-end px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0"
                          >
                            <Megaphone className="w-4 h-4" />
                            <span>{listingId === req.id ? 'Listing...' : 'List to Claim'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live Open Job Board Monitor (Jobs Currently Available for Staff to Claim) */}
              {openForClaimRequests.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Hand className="w-4 h-4 text-violet-600" />
                      <h4 className="text-sm font-extrabold text-slate-900">
                        Live on Open Job Board — Waiting to be Claimed ({openForClaimRequests.length})
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Visible to active field staff · You can still direct-assign at any time
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {openForClaimRequests.map((req) => {
                      const pool = req.type === 'cleaning' ? activeCleaners : activeMaintTechs;
                      const currentVal =
                        selectedAssigneeByReq[req.id] ||
                        pool[0]?.linkedStaffId ||
                        pool[0]?.id ||
                        '';
                      return (
                        <div
                          key={req.id}
                          className="p-3.5 rounded-2xl bg-violet-50/50 border border-violet-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold uppercase">
                                Open to Claim
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  req.type === 'cleaning'
                                    ? 'bg-teal-100 text-teal-800'
                                    : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                {req.type === 'cleaning' ? 'Active Cleaners' : 'Active Maintenance Techs'}
                              </span>
                              <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-violet-600" /> Due {req.dueDate}
                              </span>
                            </div>
                            <div className="font-extrabold text-xs text-slate-900">
                              {req.propertyName} — {req.title}
                            </div>
                            {req.claimNotes && (
                              <div className="text-[11px] font-semibold text-violet-800">
                                Board Note: {req.claimNotes}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                            <select
                              value={currentVal}
                              onChange={(e) =>
                                setSelectedAssigneeByReq((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-xl border border-violet-200 bg-white text-xs font-bold text-slate-800"
                            >
                              {pool.map((member) => (
                                <option
                                  key={member.id}
                                  value={member.linkedStaffId || member.id}
                                >
                                  Override → {member.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={pool.length === 0 || assigningId === req.id}
                              onClick={() => handleAssignNow(req)}
                              className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{assigningId === req.id ? 'Assigning...' : 'Direct Assign'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {pendingManagerTasks.length > 0 && (
                <div className="pt-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {pendingManagerTasks.length} manager dispatch task(s) active in backend queue.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 2-Column Grid: Automated Routing Rules + Create & Route Request */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Automated Routing Engine Rules */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-teal-600" />
                    Automated Backend Routing Rules
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configure how incoming checkout cleanings and maintenance requests are routed automatically.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {routingRules.map((rule) => {
                  const pool =
                    rule.requestType === 'cleaning' ? activeCleaners : activeMaintTechs;
                  return (
                    <div
                      key={rule.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                rule.requestType === 'cleaning'
                                  ? 'bg-teal-100 text-teal-800'
                                  : 'bg-indigo-100 text-indigo-800'
                              }`}
                            >
                              {rule.requestType}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                              Trigger: {rule.triggerEvent.replace('_', ' ')}
                            </span>
                          </div>
                          <h4 className="font-bold text-xs text-slate-900 mt-1">{rule.name}</h4>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateRule(rule.id, { isEnabled: !rule.isEnabled })
                          }
                          className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${
                            rule.isEnabled ? 'bg-teal-600' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-all ${
                              rule.isEnabled ? 'right-0.5' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Routing Behavior
                          </label>
                          <select
                            value={rule.mode}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, {
                                mode: e.target.value as RoutingRule['mode'],
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-800"
                          >
                            <option value="manager_queue">
                              Create Unassigned → Notify Manager (Assign or List to Claim)
                            </option>
                            <option value="open_for_claim">
                              Auto-List on Open Job Board (Active Staff Can Claim)
                            </option>
                            <option value="auto_assign_active">
                              Auto-Assign to Active Group Member
                            </option>
                          </select>
                        </div>

                        {rule.mode === 'auto_assign_active' && (
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                              Preferred Active Assignee
                            </label>
                            <select
                              value={rule.preferredAssigneeId || ''}
                              onChange={(e) =>
                                handleUpdateRule(rule.id, {
                                  preferredAssigneeId: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-800"
                            >
                              <option value="">First Available Active Member</option>
                              {pool.map((m) => (
                                <option key={m.id} value={m.linkedStaffId || m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit & Auto-Route New Request */}
            <form
              onSubmit={handleSubmitNewRequest}
              className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-3.5 shadow-2xs"
            >
              <div>
                <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  Create & Route Service Request
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Let the backend routing engine dispatch automatically or pick an active specialist directly.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewReqType('cleaning')}
                  className={`py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                    newReqType === 'cleaning'
                      ? 'bg-teal-50 border-teal-500 text-teal-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Cleaning
                </button>
                <button
                  type="button"
                  onClick={() => setNewReqType('maintenance')}
                  className={`py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                    newReqType === 'maintenance'
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" /> Maintenance
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Property Unit</label>
                  <select
                    value={newReqPropertyId}
                    onChange={(e) => setNewReqPropertyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Request Title</label>
                  <input
                    type="text"
                    required
                    value={newReqTitle}
                    onChange={(e) => setNewReqTitle(e.target.value)}
                    placeholder={
                      newReqType === 'cleaning'
                        ? 'Mid-stay linen refresh & balcony sweep'
                        : 'Master bath HVAC thermostat calibration'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Priority</label>
                    <select
                      value={newReqPriority}
                      onChange={(e) =>
                        setNewReqPriority(e.target.value as 'Low' | 'Normal' | 'Urgent')
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Low">Low</option>
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent (Triggers Auto-Route)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={newReqDueDate}
                      onChange={(e) => setNewReqDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Dispatch / Assignment Mode</label>
                  <select
                    value={newReqAssigneeMode}
                    onChange={(e) => setNewReqAssigneeMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                  >
                    <option value="auto">
                      Use Automated Routing Rules (Recommended)
                    </option>
                    <option value="open_for_claim">
                      List on Open Job Board (Active Staff Can Claim)
                    </option>
                    {(newReqType === 'cleaning' ? activeCleaners : activeMaintTechs).map((m) => (
                      <option key={m.id} value={m.linkedStaffId || m.id}>
                        Direct Assign → {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {newReqAssigneeMode === 'open_for_claim' && (
                  <div>
                    <label className="block font-bold text-violet-700 mb-1">
                      Job Board Note / Pay (Shown to Eligible Crew)
                    </label>
                    <input
                      type="text"
                      value={newReqClaimNotes}
                      onChange={(e) => setNewReqClaimNotes(e.target.value)}
                      placeholder="e.g., $150 flat pay · Flexible 10 AM – 2 PM window"
                      className="w-full px-3 py-2 rounded-xl border border-violet-200 bg-violet-50/40"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Notes / Scope</label>
                  <textarea
                    rows={2}
                    value={newReqDesc}
                    onChange={(e) => setNewReqDesc(e.target.value)}
                    placeholder="Specific instructions, parts needed, or check-in deadline..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingReq}
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold transition-colors"
              >
                {isSubmittingReq ? 'Routing Request...' : 'Submit & Route Request'}
              </button>
            </form>
          </div>

          {/* All Active & Completed Work Orders + Direct Staff Messaging */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Work Orders Table */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
              <h3 className="font-extrabold text-base text-slate-900">
                All Cleaning & Maintenance Work Orders ({serviceRequests.length})
              </h3>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {serviceRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.type === 'cleaning'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {req.type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            req.workStatus === 'completed' || req.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.workStatus === 'in_progress'
                              ? 'bg-sky-100 text-sky-800'
                              : req.assignmentStatus === 'open_for_claim' || req.workStatus === 'open_for_claim'
                              ? 'bg-violet-100 text-violet-800'
                              : req.assignmentStatus === 'unassigned'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {(req.workStatus || req.status).replace(/_/g, ' ')}
                        </span>
                        {req.claimedAt && (
                          <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-bold">
                            Self-Claimed
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500">Due {req.dueDate}</span>
                      </div>
                      <div className="font-bold text-xs text-slate-900 truncate">
                        {req.propertyName}: {req.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Assignee: <strong className="text-slate-800">{req.assigneeName}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {req.status !== 'completed' &&
                        req.workStatus !== 'in_progress' &&
                        req.assignmentStatus !== 'open_for_claim' && (
                          <button
                            type="button"
                            disabled={listingId === req.id}
                            onClick={() => handleListToClaimNow(req)}
                            className="px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-[11px] font-bold text-violet-800"
                            title="Release this job to the Open Job Board so active staff can claim it"
                          >
                            {req.assigneeId ? 'Release to Claim' : 'List to Claim'}
                          </button>
                        )}
                      {req.assigneeEmail && !req.googleTaskId && (
                        <button
                          type="button"
                          onClick={() => handleSyncAssignedToWorkspace(req)}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-teal-50 border border-slate-200 text-[11px] font-bold text-teal-800"
                        >
                          Sync Tasks & Gmail
                        </button>
                      )}
                      {req.googleTaskId && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          ✓ Workspace Synced
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Direct Field Staff Messaging Console */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between shadow-2xs space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-teal-600" />
                    Field Staff Direct Messaging
                  </h3>
                </div>
                <select
                  value={chatStaffId}
                  onChange={(e) => setChatStaffId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
                >
                  {allFieldStaff.map((s) => (
                    <option key={s.id} value={s.linkedStaffId || s.id}>
                      {s.name} — {s.staffRole === 'cleaner' ? 'Cleaner' : 'Maintenance Tech'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3 h-56 overflow-y-auto space-y-2.5">
                {activeThreadMessages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No messages with {activeChatStaff?.name} yet.
                  </p>
                ) : (
                  activeThreadMessages.map((msg) => {
                    const isMgr = msg.senderRole === 'manager';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMgr ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                            isMgr
                              ? 'bg-teal-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="text-[10px] opacity-75 font-bold mb-0.5">
                            {msg.senderName}
                          </div>
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={`Message ${activeChatStaff?.name || 'staff'}...`}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-teal-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 2: CONTACT GROUPS DIRECTORY (OWNERS, GUESTS, STAFF, CUSTOM)  */}
      {/* ================================================================= */}
      {mode === 'groups' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 4 cols: Group List & Create New Group */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">Contact Groups</h3>
                  <p className="text-xs text-slate-500">
                    Organize owners, guests, active cleaners, maintenance techs, vendors & custom lists.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewGroupForm(!showNewGroupForm)}
                  className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Group</span>
                </button>
              </div>

              {showNewGroupForm && (
                <form
                  onSubmit={handleCreateGroup}
                  className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-2.5 text-xs"
                >
                  <div className="font-extrabold text-teal-900">Create New Group</div>
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="e.g., North OC Peak-Season Cleaners"
                    className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white"
                  />
                  <select
                    value={newGroupCat}
                    onChange={(e) => setNewGroupCat(e.target.value as ContactGroupCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white font-semibold"
                  >
                    <option value="owners">Owners</option>
                    <option value="guests">Guests</option>
                    <option value="cleaners">Cleaners (Feeds Assignment Pool)</option>
                    <option value="maintenance">Maintenance Techs (Feeds Assignment Pool)</option>
                    <option value="vendors">Vendors</option>
                    <option value="custom">Custom Group</option>
                  </select>
                  <input
                    type="text"
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder="Short description..."
                    className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewGroupForm(false)}
                      className="px-3 py-1.5 rounded-lg bg-white text-slate-600 font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-bold"
                    >
                      Create Group
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {contactGroups.map((group) => {
                  const activeCount = group.members.filter((m) => m.isActive).length;
                  const isSelected = group.id === selectedGroup?.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setSelectedGroupId(group.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-teal-50 border-teal-400 shadow-xs'
                          : 'bg-slate-50 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${CATEGORY_COLORS[group.category]}`}
                        >
                          {group.category}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          {activeCount}/{group.members.length} active
                        </span>
                      </div>
                      <div className="font-extrabold text-sm text-slate-900 mt-1">
                        {group.name}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        {group.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 8 cols: Group Members & Add Member */}
          {selectedGroup && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${CATEGORY_COLORS[selectedGroup.category]}`}
                      >
                        {selectedGroup.category}
                      </span>
                      {selectedGroup.isSystem && (
                        <span className="text-[10px] font-bold text-slate-400">
                          Core Operations Group
                        </span>
                      )}
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                      {selectedGroup.name}
                    </h3>
                    <p className="text-xs text-slate-500">{selectedGroup.description}</p>
                  </div>

                  {!selectedGroup.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(selectedGroup.id)}
                      className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 self-start"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Group</span>
                    </button>
                  )}
                </div>

                {/* Members Table */}
                <div className="space-y-2.5">
                  {selectedGroup.members.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                      No members in this group yet. Add your first contact below.
                    </div>
                  ) : (
                    selectedGroup.members.map((member) => (
                      <div
                        key={member.id}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900">
                              {member.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                member.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {member.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {member.email} · {member.phone}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {member.roleLabel}
                            {member.specialty ? ` · ${member.specialty}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMemberActive(selectedGroup.id, member.id)
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors ${
                              member.isActive
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {member.isActive ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Set Inactive</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveMember(selectedGroup.id, member.id)}
                            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200"
                            title="Remove from group"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Member Form */}
                <form
                  onSubmit={handleAddMemberToGroup}
                  className="pt-4 border-t border-slate-200 space-y-3"
                >
                  <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-500">
                    Add Member to "{selectedGroup.name}"
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    <input
                      type="text"
                      required
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder="Full Name *"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                    />
                    <input
                      type="email"
                      required
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="Email Address *"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                    />
                    <input
                      type="tel"
                      value={memberPhone}
                      onChange={(e) => setMemberPhone(e.target.value)}
                      placeholder="Phone (410) 555-..."
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                    />
                    <input
                      type="text"
                      value={memberRoleLabel}
                      onChange={(e) => setMemberRoleLabel(e.target.value)}
                      placeholder="Role / Title"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                    />
                    <input
                      type="text"
                      value={memberSpecialty}
                      onChange={(e) => setMemberSpecialty(e.target.value)}
                      placeholder="Zone / Specialty (Optional)"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Group</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
