import React, { useState } from 'react';
import {
  FolderOpen,
  FileSpreadsheet,
  Calendar,
  CheckSquare,
  Mail,
  FileText,
  Video,
  ExternalLink,
  RefreshCw,
  Plus,
  CheckCircle2,
  Trash2,
  Share2,
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  Wrench,
  ClipboardCheck,
  Building2,
  Users,
  Copy,
  Check,
} from 'lucide-react';
import {
  Booking,
  ExportedSheetRecord,
  MeetSessionRecord,
  Property,
  ServiceRequest,
} from '../types';
import { STAFF_ROSTER } from '../data/mockData';
import { GoogleSignInButton } from './GoogleSignInButton';
import { WorkspaceConfirmAction } from './WorkspaceConfirmModal';
import {
  createGoogleMeetSpace,
  createOperationsGoogleTask,
  createOwnerContractGoogleDoc,
  deleteGoogleTask,
  DriveFileItem,
  ensureUnitDriveFolder,
  ensureUnitGoogleCalendar,
  exportOperationsToGoogleSheet,
  GoogleCalendarEventItem,
  GoogleTaskItem,
  listDriveFolderContents,
  listOperationsGoogleTasks,
  listUnitCalendarEvents,
  sendGmailMessage,
  SheetExportType,
  syncBookingToUnitCalendar,
  updateGoogleTaskStatus,
  WorkspaceAuthError,
} from '../services/googleWorkspace';

interface WorkspaceHubPanelProps {
  googleUserEmail: string | null;
  googleToken: string | null;
  isSigningInGoogle: boolean;
  onGoogleSignIn: () => void;
  onTokenExpired: () => void;
  onRequestConfirm: (action: WorkspaceConfirmAction) => void;
  properties: Property[];
  onUpdateProperties: (properties: Property[]) => void;
  bookings: Booking[];
  onUpdateBookings: (bookings: Booking[]) => void;
  serviceRequests: ServiceRequest[];
  onUpdateServiceRequests: (requests: ServiceRequest[]) => void;
  exportedSheets: ExportedSheetRecord[];
  onUpdateExportedSheets: (sheets: ExportedSheetRecord[]) => void;
  meetSessions: MeetSessionRecord[];
  onUpdateMeetSessions: (sessions: MeetSessionRecord[]) => void;
}

type WorkspaceSection =
  | 'drive'
  | 'sheets'
  | 'calendar'
  | 'tasks'
  | 'contracts'
  | 'meet';

export const WorkspaceHubPanel: React.FC<WorkspaceHubPanelProps> = ({
  googleUserEmail,
  googleToken,
  isSigningInGoogle,
  onGoogleSignIn,
  onTokenExpired,
  onRequestConfirm,
  properties,
  onUpdateProperties,
  bookings,
  onUpdateBookings,
  serviceRequests,
  onUpdateServiceRequests,
  exportedSheets,
  onUpdateExportedSheets,
  meetSessions,
  onUpdateMeetSessions,
}) => {
  const [section, setSection] = useState<WorkspaceSection>('drive');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Drive live folder viewer state
  const [inspectingUnitId, setInspectingUnitId] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);

  // Calendar live events viewer state
  const [inspectingCalUnitId, setInspectingCalUnitId] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEventItem[]>([]);

  // Tasks live viewer + new request form state
  const [liveTasks, setLiveTasks] = useState<GoogleTaskItem[]>([]);
  const [reqType, setReqType] = useState<'cleaning' | 'maintenance'>('cleaning');
  const [reqPropertyId, setReqPropertyId] = useState<string>(properties[0]?.id || 'prop-1');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqPriority, setReqPriority] = useState<'Low' | 'Normal' | 'Urgent'>('Normal');
  const [reqDueDate, setReqDueDate] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [reqStaffId, setReqStaffId] = useState<string>(STAFF_ROSTER[0].id);
  const [reqCustomEmail, setReqCustomEmail] = useState<string>(STAFF_ROSTER[0].email);
  const [sendEmailWithTask, setSendEmailWithTask] = useState(true);

  // Meet form state
  const [meetTopic, setMeetTopic] = useState('Owner Management Contract Review');
  const [meetPropertyId, setMeetPropertyId] = useState<string>(properties[0]?.id || 'prop-1');
  const [meetRecipientEmail, setMeetRecipientEmail] = useState<string>(
    properties[0]?.ownerEmail || ''
  );
  const [emailMeetInvite, setEmailMeetInvite] = useState(true);
  const [copiedMeetId, setCopiedMeetId] = useState<string | null>(null);

  // Contracts fee customization
  const [managementFeePct, setManagementFeePct] = useState(15);

  const showSuccess = (text: string) => {
    setBanner({ type: 'success', text });
  };

  const handleApiError = (err: unknown) => {
    if (err instanceof WorkspaceAuthError) {
      onTokenExpired();
      setBanner({ type: 'error', text: err.message });
    } else {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google Workspace request failed.',
      });
    }
  };

  const requireToken = (): string | null => {
    if (!googleToken) {
      setBanner({
        type: 'error',
        text: 'Please sign in with Google first to connect Google Workspace.',
      });
      return null;
    }
    return googleToken;
  };

  // ---------------- GOOGLE DRIVE ----------------
  const requestProvisionUnitFolder = (property: Property) => {
    const token = requireToken();
    if (!token) return;

    onRequestConfirm({
      title: 'Create Unit Folder in Google Drive',
      serviceBadges: ['Google Drive'],
      description: `Ensure the dedicated folder structure exists for "${property.name}" inside your Google Drive.`,
      details: [
        'Locate or create root folder: /Rental Units',
        `Locate or create unit subfolder: /Rental Units/${property.name}`,
        'Link the Google Drive folder URL to this rental unit profile',
      ],
      confirmLabel: 'Create / Link Folder',
      onConfirm: async () => {
        try {
          const { unitFolder } = await ensureUnitDriveFolder(token, property.name);
          const url =
            unitFolder.webViewLink || `https://drive.google.com/drive/folders/${unitFolder.id}`;
          onUpdateProperties(
            properties.map((p) =>
              p.id === property.id
                ? { ...p, googleDriveFolderId: unitFolder.id, googleDriveFolderUrl: url }
                : p
            )
          );
          showSuccess(`Linked Google Drive folder "/Rental Units/${property.name}".`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const requestProvisionAllFolders = () => {
    const token = requireToken();
    if (!token) return;

    onRequestConfirm({
      title: 'Provision All Unit Folders in Google Drive',
      serviceBadges: ['Google Drive'],
      description: `Create or link "/Rental Units/<unit name>" folders for all ${properties.length} Ocean City rental properties.`,
      details: [
        'Locate or create parent folder: /Rental Units',
        ...properties.map((p) => `Folder: /Rental Units/${p.name}`),
      ],
      confirmLabel: `Provision ${properties.length} Folders`,
      onConfirm: async () => {
        try {
          const updatedProps = [...properties];
          for (let i = 0; i < updatedProps.length; i++) {
            const p = updatedProps[i];
            const { unitFolder } = await ensureUnitDriveFolder(token, p.name);
            updatedProps[i] = {
              ...p,
              googleDriveFolderId: unitFolder.id,
              googleDriveFolderUrl:
                unitFolder.webViewLink ||
                `https://drive.google.com/drive/folders/${unitFolder.id}`,
            };
          }
          onUpdateProperties(updatedProps);
          showSuccess(
            `Provisioned Google Drive folders for all ${updatedProps.length} units under "/Rental Units/".`
          );
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const handleInspectDriveFolder = async (property: Property) => {
    const token = requireToken();
    if (!token || !property.googleDriveFolderId) return;
    setBusyKey(`drive-${property.id}`);
    setInspectingUnitId(property.id);
    try {
      const files = await listDriveFolderContents(token, property.googleDriveFolderId);
      setDriveFiles(files);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  };

  // ---------------- GOOGLE SHEETS ----------------
  const requestExportToSheets = (reportType: SheetExportType) => {
    const token = requireToken();
    if (!token) return;

    const tabsSummary =
      reportType === 'Full Operations Workbook'
        ? '3 tabs: Check-Ins & Check-Outs, Guest Information, and Property Metrics'
        : `1 tab: ${reportType}`;

    onRequestConfirm({
      title: `Export ${reportType} to Google Sheets`,
      serviceBadges: ['Google Sheets', 'Google Drive'],
      description: `Create a new spreadsheet in your Google Drive containing live OC Rental Pro reservation and property data.`,
      details: [
        `Create spreadsheet with ${tabsSummary}`,
        `Export ${bookings.length} reservations (check-ins, check-outs, guest contact info, door codes)`,
        `Export ${properties.length} rental unit metrics (occupancy, YTD revenue, nightly rates, ratings)`,
        'Organize spreadsheet under "/Rental Units" in Google Drive',
      ],
      confirmLabel: 'Create Google Sheet',
      onConfirm: async () => {
        try {
          const res = await exportOperationsToGoogleSheet(
            token,
            properties,
            bookings,
            reportType
          );
          const record: ExportedSheetRecord = {
            id: `sheet-${Date.now()}`,
            title: res.title,
            spreadsheetId: res.spreadsheetId,
            spreadsheetUrl: res.spreadsheetUrl,
            reportType,
            rowCount: res.rowCount,
            createdAt: new Date().toISOString(),
          };
          onUpdateExportedSheets([record, ...exportedSheets]);
          showSuccess(`Exported "${res.title}" to Google Sheets (${res.rowCount} rows).`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // ---------------- GOOGLE CALENDAR ----------------
  const requestSetupUnitCalendar = (property: Property) => {
    const token = requireToken();
    if (!token) return;

    const unitBookings = bookings.filter((b) => b.propertyId === property.id);

    onRequestConfirm({
      title: `Setup & Sync Google Calendar for ${property.name}`,
      serviceBadges: ['Google Calendar'],
      description: `Create a dedicated Google Calendar for this rental unit, share it with the property owner, and sync active bookings.`,
      details: [
        `Create or reuse calendar: "OC Rental Pro - ${property.name}"`,
        property.ownerEmail
          ? `Share calendar (read access) with owner: ${property.ownerName} (${property.ownerEmail})`
          : `Link calendar to Owner Portal for ${property.ownerName}`,
        `Sync ${unitBookings.filter((b) => !b.googleCalendarEventId).length} unsynced booking(s) to this unit calendar`,
      ],
      confirmLabel: 'Sync Unit Calendar',
      onConfirm: async () => {
        try {
          const cal = await ensureUnitGoogleCalendar(token, property);
          const updatedBookings = [...bookings];

          for (let i = 0; i < updatedBookings.length; i++) {
            const b = updatedBookings[i];
            if (b.propertyId === property.id && !b.googleCalendarEventId) {
              const ev = await syncBookingToUnitCalendar(token, cal.calendarId, b, property);
              updatedBookings[i] = {
                ...b,
                googleCalendarEventId: ev.eventId,
                googleCalendarEventUrl: ev.eventUrl,
              };
            }
          }

          onUpdateProperties(
            properties.map((p) =>
              p.id === property.id
                ? {
                    ...p,
                    googleCalendarId: cal.calendarId,
                    googleCalendarUrl: cal.calendarUrl,
                    googleCalendarSharedWithOwner: cal.sharedWithOwner,
                  }
                : p
            )
          );
          onUpdateBookings(updatedBookings);
          showSuccess(
            `Google Calendar synced for "${property.name}"${cal.sharedWithOwner ? ` and shared with ${property.ownerEmail}` : ''}.`
          );
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const handleLoadCalendarEvents = async (property: Property) => {
    const token = requireToken();
    if (!token || !property.googleCalendarId) return;
    setBusyKey(`cal-${property.id}`);
    setInspectingCalUnitId(property.id);
    try {
      const events = await listUnitCalendarEvents(token, property.googleCalendarId);
      setCalendarEvents(events);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  };

  // ---------------- GOOGLE TASKS + GMAIL ----------------
  const handleRefreshGoogleTasks = async () => {
    const token = requireToken();
    if (!token) return;
    setBusyKey('tasks-refresh');
    try {
      const result = await listOperationsGoogleTasks(token);
      setLiveTasks(result.tasks);
      showSuccess(`Loaded ${result.tasks.length} task(s) from Google Tasks.`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleStaffChange = (staffId: string) => {
    setReqStaffId(staffId);
    const staff = STAFF_ROSTER.find((s) => s.id === staffId);
    if (staff) {
      setReqCustomEmail(staff.email);
    }
  };

  const requestCreateServiceTask = (e: React.FormEvent) => {
    e.preventDefault();
    const token = requireToken();
    if (!token) return;

    const prop = properties.find((p) => p.id === reqPropertyId);
    const staff = STAFF_ROSTER.find((s) => s.id === reqStaffId);
    if (!prop || !reqTitle.trim()) return;

    const assigneeName = staff?.name || 'Assigned Team Member';
    const assigneeEmail = reqCustomEmail.trim();

    onRequestConfirm({
      title: `Create ${reqType === 'cleaning' ? 'Cleaning' : 'Maintenance'} Request`,
      serviceBadges: sendEmailWithTask ? ['Google Tasks', 'Gmail'] : ['Google Tasks'],
      description: `Add this work order to Google Tasks${sendEmailWithTask && assigneeEmail ? ` and send an email notification via Gmail to ${assigneeEmail}` : ''}.`,
      details: [
        `Google Tasks List: OC Rental Pro - ${reqType === 'cleaning' ? 'Cleaning' : 'Maintenance'} Requests`,
        `Task: [${prop.name}] ${reqTitle} (Due: ${reqDueDate} · Priority: ${reqPriority})`,
        ...(sendEmailWithTask && assigneeEmail
          ? [`Send Gmail dispatch email to: ${assigneeName} <${assigneeEmail}>`]
          : []),
      ],
      confirmLabel: sendEmailWithTask ? 'Create Task & Send Email' : 'Create Google Task',
      onConfirm: async () => {
        try {
          const payload = {
            type: reqType,
            propertyId: prop.id,
            propertyName: prop.name,
            title: reqTitle.trim(),
            description: reqDesc.trim() || `${reqType} service requested for ${prop.name}.`,
            priority: reqPriority,
            dueDate: reqDueDate,
            assigneeName,
            assigneeEmail,
          };

          const taskRes = await createOperationsGoogleTask(token, payload);

          let gmailMessageId: string | undefined;
          let emailSentAt: string | undefined;

          if (sendEmailWithTask && assigneeEmail) {
            const emailBody = [
              `Hello ${assigneeName},`,
              ``,
              `A new ${reqType.toUpperCase()} work order has been assigned to you via OC Rental Pro:`,
              ``,
              `Rental Unit: ${prop.name}`,
              `Address: ${prop.address}, ${prop.city}, ${prop.state} ${prop.zip}`,
              `Task: ${payload.title}`,
              `Priority: ${payload.priority}`,
              `Due Date: ${payload.dueDate}`,
              `Details: ${payload.description}`,
              ``,
              `Smart Lock Model: ${prop.checkInInstructions.smartLockModel}`,
              `Parking: ${prop.checkInInstructions.parkingInstructions}`,
              ``,
              `This request has also been added to the OC Rental Pro Google Tasks board. Please mark it complete once finished.`,
              ``,
              `— OC Rental Pro Operations Team`,
              `(410) 555-7700`,
            ].join('\n');

            const mailRes = await sendGmailMessage(token, {
              to: assigneeEmail,
              subject: `[OC Rental Pro ${reqPriority}] ${reqType === 'cleaning' ? 'Cleaning' : 'Maintenance'}: ${prop.name} - ${payload.title}`,
              body: emailBody,
            });
            gmailMessageId = mailRes.id;
            emailSentAt = new Date().toISOString();
          }

          const newReq: ServiceRequest = {
            id: `req-${Date.now()}`,
            ...payload,
            status: 'open',
            googleTaskId: taskRes.taskId,
            googleTaskListId: taskRes.taskListId,
            gmailMessageId,
            emailSentAt,
            createdAt: new Date().toISOString(),
          };

          onUpdateServiceRequests([newReq, ...serviceRequests]);
          setReqTitle('');
          setReqDesc('');
          const refreshed = await listOperationsGoogleTasks(token);
          setLiveTasks(refreshed.tasks);
          showSuccess(
            `Created Google Task for "${prop.name}"${gmailMessageId ? ` and emailed ${assigneeEmail} via Gmail` : ''}.`
          );
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const requestSyncExistingRequestToGoogle = (req: ServiceRequest) => {
    const token = requireToken();
    if (!token) return;
    const prop = properties.find((p) => p.id === req.propertyId);

    onRequestConfirm({
      title: 'Push Request to Google Tasks & Email Assignee',
      serviceBadges: ['Google Tasks', 'Gmail'],
      description: `Sync "${req.title}" to Google Tasks and email the assigned ${req.type === 'cleaning' ? 'cleaner' : 'maintenance technician'}.`,
      details: [
        `Create Google Task in "OC Rental Pro - ${req.type === 'cleaning' ? 'Cleaning' : 'Maintenance'} Requests"`,
        `Email dispatch details via Gmail to ${req.assigneeName} <${req.assigneeEmail}>`,
      ],
      confirmLabel: 'Sync Task & Send Gmail',
      onConfirm: async () => {
        try {
          const taskRes = await createOperationsGoogleTask(token, req);
          const mailRes = await sendGmailMessage(token, {
            to: req.assigneeEmail,
            subject: `[OC Rental Pro ${req.priority}] ${req.type === 'cleaning' ? 'Cleaning' : 'Maintenance'}: ${req.propertyName} - ${req.title}`,
            body: `Hello ${req.assigneeName},\n\nAssigned ${req.type} request for ${req.propertyName}${prop ? ` (${prop.address})` : ''}:\n\nTitle: ${req.title}\nDue: ${req.dueDate}\nPriority: ${req.priority}\nDetails: ${req.description}\n\n— OC Rental Pro Operations`,
          });

          onUpdateServiceRequests(
            serviceRequests.map((item) =>
              item.id === req.id
                ? {
                    ...item,
                    googleTaskId: taskRes.taskId,
                    googleTaskListId: taskRes.taskListId,
                    gmailMessageId: mailRes.id,
                    emailSentAt: new Date().toISOString(),
                  }
                : item
            )
          );
          const refreshed = await listOperationsGoogleTasks(token);
          setLiveTasks(refreshed.tasks);
          showSuccess(`Synced "${req.title}" to Google Tasks and emailed ${req.assigneeEmail}.`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const requestToggleGoogleTask = (task: GoogleTaskItem) => {
    const token = requireToken();
    if (!token) return;
    const nextCompleted = task.status !== 'completed';

    onRequestConfirm({
      title: nextCompleted ? 'Mark Google Task Complete?' : 'Reopen Google Task?',
      serviceBadges: ['Google Tasks'],
      description: `Update the status of "${task.title}" in Google Tasks.`,
      details: [
        `Task: ${task.title}`,
        `New Status: ${nextCompleted ? 'Completed' : 'Needs Action (Open)'}`,
      ],
      confirmLabel: nextCompleted ? 'Mark Completed' : 'Reopen Task',
      onConfirm: async () => {
        try {
          await updateGoogleTaskStatus(token, task.taskListId, task.id, nextCompleted);
          setLiveTasks((prev) =>
            prev.map((t) =>
              t.id === task.id
                ? { ...t, status: nextCompleted ? 'completed' : 'needsAction' }
                : t
            )
          );
          onUpdateServiceRequests(
            serviceRequests.map((r) =>
              r.googleTaskId === task.id
                ? { ...r, status: nextCompleted ? 'completed' : 'open' }
                : r
            )
          );
          showSuccess(`Updated task "${task.title}" in Google Tasks.`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const requestDeleteGoogleTask = (task: GoogleTaskItem) => {
    const token = requireToken();
    if (!token) return;

    onRequestConfirm({
      title: 'Delete Google Task?',
      serviceBadges: ['Google Tasks'],
      description: `Permanently delete "${task.title}" from your Google Tasks list.`,
      details: [`Delete task: ${task.title}`, 'This action cannot be undone in Google Tasks.'],
      confirmLabel: 'Delete Task',
      isDestructive: true,
      onConfirm: async () => {
        try {
          await deleteGoogleTask(token, task.taskListId, task.id);
          setLiveTasks((prev) => prev.filter((t) => t.id !== task.id));
          showSuccess(`Deleted "${task.title}" from Google Tasks.`);
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // ---------------- GOOGLE DOCS CONTRACTS ----------------
  const requestGenerateOwnerContract = (property: Property) => {
    const token = requireToken();
    if (!token) return;

    onRequestConfirm({
      title: `Generate Owner Management Contract (Google Docs)`,
      serviceBadges: ['Google Docs', 'Google Drive'],
      description: `Create an official Property Management Agreement for "${property.name}" in Google Docs and make it visible inside the Owner Portal.`,
      details: [
        `Create Google Doc: "Property Management Agreement - ${property.name} (${property.ownerName})"`,
        `Include ${managementFeePct}% management commission, monthly payout terms, tax compliance, and signature block`,
        `File document inside Google Drive folder: /Rental Units/${property.name}`,
        ...(property.ownerEmail
          ? [`Share document (commenter access) with owner: ${property.ownerEmail}`]
          : []),
      ],
      confirmLabel: 'Generate Contract in Docs',
      onConfirm: async () => {
        try {
          const res = await createOwnerContractGoogleDoc(token, property, managementFeePct);
          onUpdateProperties(
            properties.map((p) =>
              p.id === property.id
                ? {
                    ...p,
                    googleDriveFolderId: res.folderId,
                    googleDriveFolderUrl: res.folderUrl,
                    googleContractDocId: res.documentId,
                    googleContractDocUrl: res.documentUrl,
                    googleContractTitle: res.title,
                    googleContractStatus: 'Pending Owner Review',
                    googleContractUpdatedAt: new Date().toISOString(),
                  }
                : p
            )
          );
          showSuccess(
            `Created Google Docs contract for "${property.name}" and filed it in "/Rental Units/${property.name}". It is now visible in the Owner Portal.`
          );
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // ---------------- GOOGLE MEET ----------------
  const requestCreateMeetSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const token = requireToken();
    if (!token) return;
    const prop = properties.find((p) => p.id === meetPropertyId);

    onRequestConfirm({
      title: 'Create Google Meet Video Room',
      serviceBadges: emailMeetInvite && meetRecipientEmail ? ['Google Meet', 'Gmail'] : ['Google Meet'],
      description: `Generate a live Google Meet conference link for "${meetTopic}".`,
      details: [
        'Create a new Google Meet space via Meet API',
        ...(prop ? [`Associate meeting with property: ${prop.name}`] : []),
        ...(emailMeetInvite && meetRecipientEmail
          ? [`Email the Google Meet join link via Gmail to: ${meetRecipientEmail}`]
          : []),
      ],
      confirmLabel: 'Create Google Meet',
      onConfirm: async () => {
        try {
          const space = await createGoogleMeetSpace(token);
          let inviteEmailed = false;

          if (emailMeetInvite && meetRecipientEmail.trim()) {
            await sendGmailMessage(token, {
              to: meetRecipientEmail.trim(),
              subject: `[OC Rental Pro] Google Meet Invitation: ${meetTopic}`,
              body: [
                `Hello,`,
                ``,
                `You have been invited to a Google Meet video session with OC Rental Pro:`,
                ``,
                `Topic: ${meetTopic}`,
                ...(prop ? [`Rental Unit: ${prop.name} (${prop.address})`] : []),
                `Join Google Meet: ${space.meetingUri}`,
                `Meeting Code: ${space.meetingCode}`,
                ``,
                `— OC Rental Pro Management Team`,
              ].join('\n'),
            });
            inviteEmailed = true;
          }

          const record: MeetSessionRecord = {
            id: `meet-${Date.now()}`,
            topic: meetTopic,
            propertyName: prop?.name,
            participantEmail: meetRecipientEmail.trim() || undefined,
            meetingUri: space.meetingUri,
            meetingCode: space.meetingCode,
            createdAt: new Date().toISOString(),
            inviteEmailed,
          };

          onUpdateMeetSessions([record, ...meetSessions]);
          showSuccess(
            `Google Meet space created (${space.meetingCode})${inviteEmailed ? ` and invite emailed to ${meetRecipientEmail}` : ''}.`
          );
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Connection Status Card */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white rounded-3xl p-6 shadow-lg border border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-teal-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Google Workspace Operations Suite</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white">
            Drive · Sheets · Calendar · Tasks · Gmail · Docs · Meet
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl">
            {googleToken
              ? `Connected as ${googleUserEmail}. Every operation below executes directly against your Google Workspace account after your confirmation.`
              : 'Sign in with Google to activate live unit folders, spreadsheet exports, owner booking calendars, cleaning/maintenance tasks, Gmail dispatch, Docs contracts, and Meet rooms.'}
          </p>
        </div>

        <div className="shrink-0">
          {googleToken ? (
            <div className="flex items-center gap-2.5 bg-emerald-500/15 border border-emerald-400/30 rounded-2xl px-4 py-2.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <div>
                <span className="font-bold text-emerald-300 block">Workspace Connected</span>
                <span className="text-slate-300 text-[11px]">{googleUserEmail}</span>
              </div>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              isLoading={isSigningInGoogle}
              label="Sign in with Google"
            />
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'drive' as const, label: 'Drive Unit Folders', icon: FolderOpen },
          { id: 'sheets' as const, label: 'Sheets Exports', icon: FileSpreadsheet },
          { id: 'calendar' as const, label: 'Unit Calendars', icon: Calendar },
          { id: 'tasks' as const, label: 'Cleaning & Maintenance (Tasks + Gmail)', icon: CheckSquare },
          { id: 'contracts' as const, label: 'Owner Contracts (Docs)', icon: FileText },
          { id: 'meet' as const, label: 'Google Meet', icon: Video },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all border ${
                active
                  ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: GOOGLE DRIVE UNIT FOLDERS */}
      {section === 'drive' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Google Drive Folder Hierarchy: <span className="font-mono text-teal-700 text-base">/Rental Units/&lt;unit name&gt;</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically create and organize a dedicated Google Drive folder for every Ocean City rental property.
                </p>
              </div>
              <button
                type="button"
                onClick={requestProvisionAllFolders}
                className="px-4 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shrink-0"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Provision All {properties.length} Unit Folders</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {properties.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-teal-700">
                        /Rental Units/{p.name}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 mt-0.5">{p.name}</h4>
                      <p className="text-[11px] text-slate-500">
                        Owner: {p.ownerName} · {p.neighborhood}
                      </p>
                    </div>
                    {p.googleDriveFolderId ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                        Linked
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold shrink-0">
                        Not Created
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => requestProvisionUnitFolder(p)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs transition-colors"
                    >
                      {p.googleDriveFolderId ? 'Verify Folder' : 'Create Drive Folder'}
                    </button>

                    {p.googleDriveFolderId && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInspectDriveFolder(p)}
                          className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1"
                        >
                          {busyKey === `drive-${p.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>View Files</span>
                        </button>
                        <a
                          href={p.googleDriveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1 ml-auto"
                        >
                          <span>Open in Drive</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {inspectingUnitId && (
              <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm">
                    Drive Contents: /Rental Units/
                    {properties.find((p) => p.id === inspectingUnitId)?.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setInspectingUnitId(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>

                {driveFiles.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Folder is currently empty. Generate an Owner Contract in Google Docs or drop unit files into this folder in Drive.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-white block truncate">{file.name}</span>
                          <span className="text-[11px] text-slate-400">
                            Updated {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : 'recently'}
                          </span>
                        </div>
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold flex items-center gap-1 shrink-0"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: GOOGLE SHEETS EXPORTS */}
      {section === 'sheets' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Export Operations & Metrics to Google Sheets
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Export live check-ins, check-outs, guest contact records, and portfolio revenue metrics into formatted Google Spreadsheets saved under <span className="font-mono">/Rental Units</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  type: 'Full Operations Workbook' as const,
                  desc: 'All 3 tabs: Check-Ins/Outs, Guest Directory, and Property Metrics in one workbook.',
                  badge: 'Recommended',
                },
                {
                  type: 'Check-Ins & Check-Outs' as const,
                  desc: `${bookings.length} stays with arrival/departure dates, door codes, nights, and channels.`,
                  badge: 'Arrivals',
                },
                {
                  type: 'Guest Directory' as const,
                  desc: 'Guest names, emails, mobile numbers, party size, payment methods, and totals.',
                  badge: 'CRM',
                },
                {
                  type: 'Property Metrics' as const,
                  desc: `${properties.length} units with 30-day occupancy %, YTD gross revenue, rates, and ratings.`,
                  badge: 'KPIs',
                },
              ].map((card) => (
                <div
                  key={card.type}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-4"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      {card.badge}
                    </span>
                    <h4 className="font-extrabold text-sm text-slate-900 mt-2">{card.type}</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestExportToSheets(card.type)}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Export to Sheets</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Export History */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <h4 className="text-base font-bold text-slate-900">
              Recent Google Sheets Exports ({exportedSheets.length})
            </h4>
            {exportedSheets.length === 0 ? (
              <p className="text-xs text-slate-500">
                No spreadsheets exported yet. Choose an export option above to generate your first Google Sheet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {exportedSheets.map((s) => (
                  <div
                    key={s.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{s.title}</span>
                      <span className="text-slate-500">
                        {s.reportType} · {s.rowCount} rows · Created{' '}
                        {new Date(s.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <a
                      href={s.spreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1.5 w-fit"
                    >
                      <span>Open Spreadsheet</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: GOOGLE CALENDAR PER-UNIT SYNC */}
      {section === 'calendar' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Per-Unit Google Calendars & Owner Sharing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Each rental unit gets its own dedicated Google Calendar shared directly with the unit's owner. New and existing bookings sync automatically as calendar events.
              </p>
            </div>

            <div className="space-y-3">
              {properties.map((p) => {
                const unitBookings = bookings.filter((b) => b.propertyId === p.id);
                const syncedCount = unitBookings.filter((b) => b.googleCalendarEventId).length;
                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-slate-900">{p.name}</h4>
                        {p.googleCalendarId ? (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                            Calendar Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                            Not Provisioned
                          </span>
                        )}
                        {p.googleCalendarSharedWithOwner && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                            <Share2 className="w-3 h-3" /> Shared with Owner
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Owner: <strong>{p.ownerName}</strong> ({p.ownerEmail || 'No email'}) ·{' '}
                        {syncedCount}/{unitBookings.length} booking(s) pushed to Google Calendar
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => requestSetupUnitCalendar(p)}
                        className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {p.googleCalendarId ? 'Sync Bookings & Share' : 'Create Unit Calendar'}
                        </span>
                      </button>

                      {p.googleCalendarId && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLoadCalendarEvents(p)}
                            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1"
                          >
                            {busyKey === `cal-${p.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            <span>Load Live Events</span>
                          </button>
                          <a
                            href={p.googleCalendarUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1"
                          >
                            <span>Open Calendar</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {inspectingCalUnitId && (
              <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm">
                    Live Google Calendar Events:{' '}
                    {properties.find((p) => p.id === inspectingCalUnitId)?.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setInspectingCalUnitId(null)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
                {calendarEvents.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No events found on this unit's Google Calendar yet. Click "Sync Bookings & Share" to push reservations.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {calendarEvents.map((ev) => (
                      <div key={ev.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                        <div>
                          <span className="font-bold text-white block">{ev.summary}</span>
                          <span className="text-slate-400">
                            {ev.start?.dateTime || ev.start?.date} → {ev.end?.dateTime || ev.end?.date}
                          </span>
                        </div>
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1 shrink-0"
                          >
                            <span>View Event</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: GOOGLE TASKS + GMAIL (CLEANING & MAINTENANCE) */}
      {section === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 cols: Create Cleaning or Maintenance Request */}
          <form
            onSubmit={requestCreateServiceTask}
            className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                New Cleaning / Maintenance Request
              </h3>
              <p className="text-slate-500 mt-0.5">
                Creates a Google Task and emails the assigned cleaner or maintenance technician via Gmail.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setReqType('cleaning');
                  const cleaner = STAFF_ROSTER.find((s) => s.role === 'Cleaner');
                  if (cleaner) {
                    setReqStaffId(cleaner.id);
                    setReqCustomEmail(cleaner.email);
                  }
                }}
                className={`py-2.5 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                  reqType === 'cleaning'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Cleaning</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReqType('maintenance');
                  const tech = STAFF_ROSTER.find((s) => s.role === 'Maintenance Tech');
                  if (tech) {
                    setReqStaffId(tech.id);
                    setReqCustomEmail(tech.email);
                  }
                }}
                className={`py-2.5 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                  reqType === 'maintenance'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Maintenance</span>
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Rental Unit</label>
              <select
                value={reqPropertyId}
                onChange={(e) => setReqPropertyId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.neighborhood})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Request Title</label>
              <input
                type="text"
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder={
                  reqType === 'cleaning'
                    ? 'e.g. Same-day turnover clean & linen staging'
                    : 'e.g. Repair deck sliding glass door latch'
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-medium text-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Work Order Details</label>
              <textarea
                rows={3}
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                placeholder="Access instructions, parts needed, or special turnover notes..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium text-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={reqDueDate}
                  onChange={(e) => setReqDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Priority</label>
                <select
                  value={reqPriority}
                  onChange={(e) => setReqPriority(e.target.value as 'Low' | 'Normal' | 'Urgent')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Assign {reqType === 'cleaning' ? 'Cleaner' : 'Maintenance Tech'}
              </label>
              <select
                value={reqStaffId}
                onChange={(e) => handleStaffChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
              >
                {STAFF_ROSTER.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role}) — {s.specialty}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Assignee Email (Gmail Dispatch Recipient)
              </label>
              <input
                type="email"
                required={sendEmailWithTask}
                value={reqCustomEmail}
                onChange={(e) => setReqCustomEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono text-xs text-slate-800"
              />
            </div>

            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmailWithTask}
                onChange={(e) => setSendEmailWithTask(e.target.checked)}
                className="rounded accent-teal-600"
              />
              <span>Automatically email assigned staff member via Gmail</span>
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Google Task & Dispatch Gmail</span>
            </button>
          </form>

          {/* Right 7 cols: Active Requests & Live Google Tasks */}
          <div className="lg:col-span-7 space-y-5">
            {/* Local / Tracked Requests */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Cleaning & Maintenance Work Orders ({serviceRequests.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Requests queued in OC Rental Pro with Google Tasks & Gmail dispatch status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshGoogleTasks}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5"
                >
                  {busyKey === 'tasks-refresh' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Sync Live Tasks</span>
                </button>
              </div>

              <div className="space-y-3">
                {serviceRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.type === 'cleaning'
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {req.type}
                        </span>
                        <span className="font-bold text-slate-900">{req.title}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        Due {req.dueDate} · {req.priority}
                      </span>
                    </div>

                    <p className="text-slate-600">{req.description}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                      <div className="text-[11px] text-slate-600">
                        <strong>{req.propertyName}</strong> · Assigned to{' '}
                        <strong>{req.assigneeName}</strong> ({req.assigneeEmail})
                      </div>

                      <div className="flex items-center gap-2">
                        {req.googleTaskId ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            ✓ In Google Tasks
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => requestSyncExistingRequestToGoogle(req)}
                            className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>Push to Tasks & Gmail</span>
                          </button>
                        )}
                        {req.emailSentAt && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px] flex items-center gap-1">
                            <Mail className="w-3 h-3" /> Emailed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Google Tasks Stream */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                Live Google Tasks Board ({liveTasks.length})
              </h4>
              {liveTasks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Click "Sync Live Tasks" above after signing in with Google to view and manage your live Cleaning and Maintenance tasks directly from Google Tasks.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {liveTasks.map((task) => {
                    const done = task.status === 'completed';
                    return (
                      <div
                        key={task.id}
                        className="py-3 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => requestToggleGoogleTask(task)}
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white hover:border-teal-500'
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-bold ${
                                  done ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {task.title}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase font-bold">
                                {task.category}
                              </span>
                            </div>
                            {task.notes && (
                              <p className="text-[11px] text-slate-500 mt-0.5 whitespace-pre-line line-clamp-2">
                                {task.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => requestDeleteGoogleTask(task)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                          title="Delete task from Google Tasks"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: OWNER MANAGEMENT CONTRACTS (GOOGLE DOCS) */}
      {section === 'contracts' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Owner Management Contracts in Google Docs
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Create and manage OC Rental Pro owner management agreements in Google Docs. Contracts are filed inside <span className="font-mono">/Rental Units/&lt;unit name&gt;</span> and displayed directly inside the Owner Portal.
              </p>
            </div>

            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs">
              <span className="font-semibold text-slate-600">Management Fee:</span>
              <select
                value={managementFeePct}
                onChange={(e) => setManagementFeePct(Number(e.target.value))}
                className="font-bold text-teal-800 bg-transparent focus:outline-hidden"
              >
                <option value={12}>12% (Preferred)</option>
                <option value={15}>15% (Standard Full-Service)</option>
                <option value={18}>18% (Turnkey Luxury)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {properties.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-teal-700">
                      Owner: {p.ownerName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.googleContractDocId
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {p.googleContractStatus || (p.googleContractDocId ? 'Linked in Docs' : 'No Contract Yet')}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">{p.name}</h4>
                  <p className="text-xs text-slate-500">
                    {p.address} · Owner Email: {p.ownerEmail || 'N/A'}
                  </p>
                  {p.googleContractTitle && (
                    <p className="text-[11px] text-teal-800 font-semibold pt-1">
                      Doc: {p.googleContractTitle}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => requestGenerateOwnerContract(p)}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      {p.googleContractDocId ? 'Regenerate Contract Doc' : 'Create Contract in Google Docs'}
                    </span>
                  </button>

                  {p.googleContractDocUrl && (
                    <a
                      href={p.googleContractDocUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 ml-auto"
                    >
                      <span>Open in Google Docs</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 6: GOOGLE MEET */}
      {section === 'meet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={requestCreateMeetSpace}
            className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4 text-xs"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Launch a Google Meet Video Room
              </h3>
              <p className="text-slate-500 mt-0.5">
                Spin up instant Google Meet calls for owner contract walkthroughs, property onboarding, or maintenance inspections.
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Meeting Topic</label>
              <input
                type="text"
                required
                value={meetTopic}
                onChange={(e) => setMeetTopic(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Related Rental Unit</label>
              <select
                value={meetPropertyId}
                onChange={(e) => {
                  setMeetPropertyId(e.target.value);
                  const found = properties.find((p) => p.id === e.target.value);
                  if (found?.ownerEmail) setMeetRecipientEmail(found.ownerEmail);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.ownerName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Participant Email (Owner / Tech / Guest)
              </label>
              <input
                type="email"
                value={meetRecipientEmail}
                onChange={(e) => setMeetRecipientEmail(e.target.value)}
                placeholder="owner@example.com"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono text-xs text-slate-800"
              />
            </div>

            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={emailMeetInvite}
                onChange={(e) => setEmailMeetInvite(e.target.checked)}
                className="rounded accent-teal-600"
              />
              <span>Email Google Meet link via Gmail</span>
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-2"
            >
              <Video className="w-4 h-4" />
              <span>Create Google Meet Space</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Active Google Meet Rooms ({meetSessions.length})
            </h3>
            {meetSessions.length === 0 ? (
              <p className="text-xs text-slate-500">
                No Google Meet rooms created yet. Use the form on the left to generate a live Google Meet room link.
              </p>
            ) : (
              <div className="space-y-3">
                {meetSessions.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{m.topic}</span>
                      <span className="text-slate-500">
                        {m.propertyName ? `${m.propertyName} · ` : ''}
                        Code: <strong className="font-mono text-slate-800">{m.meetingCode}</strong>
                        {m.inviteEmailed && m.participantEmail
                          ? ` · Emailed to ${m.participantEmail}`
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(m.meetingUri);
                          setCopiedMeetId(m.id);
                          setTimeout(() => setCopiedMeetId(null), 2000);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 font-bold text-slate-700 flex items-center gap-1"
                      >
                        {copiedMeetId === m.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                      <a
                        href={m.meetingUri}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1"
                      >
                        <span>Join Meet</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
