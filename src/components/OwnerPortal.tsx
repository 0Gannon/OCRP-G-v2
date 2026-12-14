import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  ShieldCheck,
  Wrench,
  CheckCircle2,
  X,
  FileText,
  ExternalLink,
  FolderOpen,
  Video,
  RefreshCw,
  Loader2,
  AlertCircle,
  Share2,
} from 'lucide-react';
import { Booking, MeetSessionRecord, Property, UserProfile } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';
import { WorkspaceConfirmAction } from './WorkspaceConfirmModal';
import {
  createGoogleMeetSpace,
  createOwnerContractGoogleDoc,
  ensureUnitGoogleCalendar,
  GoogleCalendarEventItem,
  listUnitCalendarEvents,
  readGoogleDocText,
  sendGmailMessage,
  syncBookingToUnitCalendar,
  WorkspaceAuthError,
} from '../services/googleWorkspace';

interface OwnerPortalProps {
  currentUser: UserProfile;
  properties: Property[];
  onUpdateProperties: (properties: Property[]) => void;
  bookings: Booking[];
  onUpdateBookings: (bookings: Booking[]) => void;
  googleUserEmail: string | null;
  googleToken: string | null;
  isSigningInGoogle: boolean;
  onGoogleSignIn: () => void;
  onTokenExpired: () => void;
  onRequestConfirm: (action: WorkspaceConfirmAction) => void;
  meetSessions: MeetSessionRecord[];
  onUpdateMeetSessions: (sessions: MeetSessionRecord[]) => void;
}

export const OwnerPortal: React.FC<OwnerPortalProps> = ({
  currentUser,
  properties,
  onUpdateProperties,
  bookings,
  onUpdateBookings,
  googleUserEmail,
  googleToken,
  isSigningInGoogle,
  onGoogleSignIn,
  onTokenExpired,
  onRequestConfirm,
  meetSessions,
  onUpdateMeetSessions,
}) => {
  // Filter properties owned by this user
  const ownedProps = properties.filter(
    (p) => currentUser.ownedPropertyIds?.includes(p.id) || p.ownerId === currentUser.id
  );

  const [showBlockStayModal, setShowBlockStayModal] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState(ownedProps[0]?.id || 'prop-1');
  const [blockStartDate, setBlockStartDate] = useState('2026-12-20');
  const [blockEndDate, setBlockEndDate] = useState('2026-12-24');
  const [blockReason, setBlockReason] = useState('Owner Family Vacation');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Live Google Docs contract preview cache per propertyId
  const [docContents, setDocContents] = useState<
    Record<string, { title: string; paragraphs: string[]; documentUrl: string }>
  >({});
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  // Live Google Calendar events per propertyId
  const [unitCalendarEvents, setUnitCalendarEvents] = useState<
    Record<string, GoogleCalendarEventItem[]>
  >({});
  const [loadingCalId, setLoadingCalId] = useState<string | null>(null);

  const totalYTD = ownedProps.reduce((acc, p) => acc + p.monthlyRevenueYTD, 0);
  const netOwnerPayout = Math.round(totalYTD * 0.85);

  const handleApiError = (err: unknown) => {
    if (err instanceof WorkspaceAuthError) {
      onTokenExpired();
      setNotice({ type: 'error', text: err.message });
    } else {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google Workspace error occurred.',
      });
    }
  };

  const handleBlockStay = (e: React.FormEvent) => {
    e.preventDefault();

    const updated = properties.map((p) => {
      if (p.id === selectedPropertyId) {
        return {
          ...p,
          channelReservations: [
            ...p.channelReservations,
            {
              channel: 'Owner Block' as const,
              startDate: blockStartDate,
              endDate: blockEndDate,
              guestName: `${currentUser.name} (${blockReason})`,
              color: '#64748b',
            },
          ],
          unavailableDates: [...p.unavailableDates, blockStartDate, blockEndDate],
        };
      }
      return p;
    });

    onUpdateProperties(updated);
    setShowBlockStayModal(false);
    setNotice({
      type: 'success',
      text: `Owner Stay Reserved! Dates (${blockStartDate} to ${blockEndDate}) are now locked out across all booking channels.`,
    });
  };

  // Load live Google Doc contract content
  const handleLoadContractFromDocs = async (prop: Property) => {
    if (!googleToken || !prop.googleContractDocId) return;
    setLoadingDocId(prop.id);
    try {
      const content = await readGoogleDocText(googleToken, prop.googleContractDocId);
      setDocContents((prev) => ({ ...prev, [prop.id]: content }));
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingDocId(null);
    }
  };

  // Generate management contract in Google Docs directly from Owner Portal (with confirmation!)
  const requestGenerateContract = (prop: Property) => {
    if (!googleToken) {
      setNotice({
        type: 'error',
        text: 'Please sign in with Google to generate and view live Google Docs contracts.',
      });
      return;
    }

    onRequestConfirm({
      title: `Create Property Management Contract in Google Docs`,
      serviceBadges: ['Google Docs', 'Google Drive'],
      description: `Generate the official OC Rental Pro management contract for "${prop.name}" in Google Docs and display it inside your Owner Portal.`,
      details: [
        `Create Google Doc: "Property Management Agreement - ${prop.name} (${prop.ownerName})"`,
        `File inside Google Drive folder: /Rental Units/${prop.name}`,
        `Load the live contract text directly into your Owner Portal`,
      ],
      confirmLabel: 'Generate Contract Doc',
      onConfirm: async () => {
        try {
          const res = await createOwnerContractGoogleDoc(googleToken, prop, 15);
          onUpdateProperties(
            properties.map((p) =>
              p.id === prop.id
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
          const content = await readGoogleDocText(googleToken, res.documentId);
          setDocContents((prev) => ({ ...prev, [prop.id]: content }));
          setNotice({
            type: 'success',
            text: `Contract created in Google Docs and saved in "/Rental Units/${prop.name}".`,
          });
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  // Sync / load unit Google Calendar for Owner visibility
  const requestConnectUnitCalendar = (prop: Property) => {
    if (!googleToken) {
      setNotice({
        type: 'error',
        text: 'Please sign in with Google to connect and view your unit Google Calendar.',
      });
      return;
    }

    const unitBookings = bookings.filter((b) => b.propertyId === prop.id);

    onRequestConfirm({
      title: `Sync & View Google Calendar for ${prop.name}`,
      serviceBadges: ['Google Calendar'],
      description: `Ensure "${prop.name}" has a dedicated Google Calendar shared with you and populated with current bookings.`,
      details: [
        `Ensure Google Calendar exists: "OC Rental Pro - ${prop.name}"`,
        ...(prop.ownerEmail ? [`Ensure owner read access for ${prop.ownerEmail}`] : []),
        `Sync ${unitBookings.filter((b) => !b.googleCalendarEventId).length} unsynced booking(s) to this calendar`,
      ],
      confirmLabel: 'Sync Unit Calendar',
      onConfirm: async () => {
        try {
          const cal = await ensureUnitGoogleCalendar(googleToken, prop);
          const updatedBookings = [...bookings];
          for (let i = 0; i < updatedBookings.length; i++) {
            const b = updatedBookings[i];
            if (b.propertyId === prop.id && !b.googleCalendarEventId) {
              const ev = await syncBookingToUnitCalendar(googleToken, cal.calendarId, b, prop);
              updatedBookings[i] = {
                ...b,
                googleCalendarEventId: ev.eventId,
                googleCalendarEventUrl: ev.eventUrl,
              };
            }
          }
          onUpdateProperties(
            properties.map((p) =>
              p.id === prop.id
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
          const events = await listUnitCalendarEvents(googleToken, cal.calendarId);
          setUnitCalendarEvents((prev) => ({ ...prev, [prop.id]: events }));
          setNotice({
            type: 'success',
            text: `Synced ${events.length} booking event(s) on your Google Calendar for "${prop.name}".`,
          });
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  const handleLoadUnitCalendarEvents = async (prop: Property) => {
    if (!googleToken || !prop.googleCalendarId) return;
    setLoadingCalId(prop.id);
    try {
      const events = await listUnitCalendarEvents(googleToken, prop.googleCalendarId);
      setUnitCalendarEvents((prev) => ({ ...prev, [prop.id]: events }));
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingCalId(null);
    }
  };

  // Start Google Meet owner consultation
  const requestStartOwnerMeet = () => {
    if (!googleToken) {
      setNotice({
        type: 'error',
        text: 'Please sign in with Google to launch a Google Meet consultation.',
      });
      return;
    }

    onRequestConfirm({
      title: 'Start Owner Consultation in Google Meet',
      serviceBadges: ['Google Meet', 'Gmail'],
      description: 'Create an instant Google Meet room to connect with your OC Rental Pro property manager and email the link.',
      details: [
        'Create a new Google Meet conference space',
        'Send meeting link via Gmail to Operations Director (ocmdpm@gmail.com)',
      ],
      confirmLabel: 'Create Google Meet',
      onConfirm: async () => {
        try {
          const space = await createGoogleMeetSpace(googleToken);
          await sendGmailMessage(googleToken, {
            to: 'ocmdpm@gmail.com',
            subject: `[OC Rental Pro] Owner Consultation Request from ${currentUser.name}`,
            body: `Hello Alex,\n\n${currentUser.name} started a Google Meet consultation from the Owner Portal.\n\nJoin Link: ${space.meetingUri}\nMeeting Code: ${space.meetingCode}\n`,
          });
          const record: MeetSessionRecord = {
            id: `meet-${Date.now()}`,
            topic: `Owner Consultation — ${currentUser.name}`,
            participantEmail: 'ocmdpm@gmail.com',
            meetingUri: space.meetingUri,
            meetingCode: space.meetingCode,
            createdAt: new Date().toISOString(),
            inviteEmailed: true,
          };
          onUpdateMeetSessions([record, ...meetSessions]);
          setNotice({
            type: 'success',
            text: `Google Meet created (${space.meetingCode})! Join link ready below and emailed to OC Rental Pro.`,
          });
        } catch (err) {
          handleApiError(err);
        }
      },
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            Homeowner Portal · {currentUser.name}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Owner Revenue, Contracts & Calendar Portal
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review your Google Docs management contracts, live Google Calendar bookings, Google Drive unit folders, and monthly payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!googleToken && (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              isLoading={isSigningInGoogle}
              label="Sign in with Google"
              compact
            />
          )}
          <button
            type="button"
            onClick={requestStartOwnerMeet}
            className="px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-all active:scale-95"
          >
            <Video className="w-4 h-4" />
            <span>Manager Call (Meet)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBlockStayModal(true)}
            className="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/30 flex items-center gap-2 transition-all active:scale-95"
          >
            <Calendar className="w-4 h-4" />
            <span>Reserve Personal Owner Stay</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 animate-in fade-in ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline opacity-75"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Owner Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            YTD Gross Rental Revenue
          </span>
          <div className="text-3xl font-black text-slate-900">
            ${totalYTD.toLocaleString()}
          </div>
          <p className="text-[11px] text-teal-700 font-medium">
            Across {ownedProps.length} residences in Ocean City, MD
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Net Owner Payouts Dispatched
          </span>
          <div className="text-3xl font-black text-emerald-600">
            ${netOwnerPayout.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-500">
            Direct deposit on the 5th of each month (15% full management fee)
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Google Workspace Status
          </span>
          <div className="text-xl font-black text-slate-900">
            {googleToken ? 'Connected' : 'Sign In Required'}
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            {googleToken
              ? `Synced with ${googleUserEmail}`
              : 'Connect Google to view live Docs contracts & unit calendars'}
          </p>
        </div>
      </div>

      {/* SECTION: OWNER MANAGEMENT CONTRACTS IN GOOGLE DOCS */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              Property Management Contracts (Google Docs)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All agreements between you and OC Rental Pro LLC are stored in Google Docs inside each unit's Google Drive folder and displayed directly here.
            </p>
          </div>
          {!googleToken && (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              isLoading={isSigningInGoogle}
              label="Connect Google Docs"
              compact
            />
          )}
        </div>

        <div className="space-y-5">
          {ownedProps.map((prop) => {
            const loadedDoc = docContents[prop.id];
            return (
              <div
                key={prop.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-base text-slate-900">
                        {prop.googleContractTitle ||
                          `Property Management Agreement — ${prop.name}`}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          prop.googleContractDocId
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {prop.googleContractStatus ||
                          (prop.googleContractDocId ? 'Linked in Google Docs' : 'Ready to Generate')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Residence: {prop.address}, {prop.city}, {prop.state} · Drive Path:{' '}
                      <span className="font-mono text-teal-700">/Rental Units/{prop.name}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {prop.googleContractDocId ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLoadContractFromDocs(prop)}
                          disabled={!googleToken || loadingDocId === prop.id}
                          className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {loadingDocId === prop.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
                          )}
                          <span>{loadedDoc ? 'Refresh from Docs' : 'View Live Contract'}</span>
                        </button>
                        <a
                          href={prop.googleContractDocUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
                        >
                          <span>Open in Google Docs</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => requestGenerateContract(prop)}
                        className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Generate Contract in Google Docs</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Embedded Live Google Doc Reader */}
                {loadedDoc ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs max-h-96 overflow-y-auto space-y-2 text-xs text-slate-700 leading-relaxed">
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                      <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">
                        Live Content Synced from Google Docs
                      </span>
                      <span className="text-[11px] text-slate-400">Read-only preview</span>
                    </div>
                    {loadedDoc.paragraphs.map((para, idx) =>
                      para.trim() === '' ? (
                        <div key={idx} className="h-2" />
                      ) : idx === 0 ? (
                        <h4 key={idx} className="text-sm font-extrabold text-slate-900">
                          {para}
                        </h4>
                      ) : (
                        <p key={idx} className={/^\d+\./.test(para) ? 'font-bold text-slate-900 pt-1' : ''}>
                          {para}
                        </p>
                      )
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>
                      {prop.googleContractDocId
                        ? 'Contract is linked in Google Docs. Click "View Live Contract" to display the full agreement text here.'
                        : 'No Google Docs contract has been generated for this residence yet. Generate it here or from the Manager Dashboard.'}
                    </span>
                    <span className="font-semibold text-slate-700 shrink-0">
                      15% Management Fee · Monthly ACH Payout
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Owned Properties List with Per-Unit Google Calendar & Drive Folder */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold text-slate-900">
          Your Managed Coastal Properties ({ownedProps.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {ownedProps.map((prop) => {
            const calEvents = unitCalendarEvents[prop.id];
            return (
              <div
                key={prop.id}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={prop.images[0]?.url}
                      alt={prop.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-teal-300 font-bold text-xs uppercase">
                      {prop.neighborhood}
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div>
                      <h4 className="font-extrabold text-lg text-slate-900">{prop.name}</h4>
                      <p className="text-xs text-slate-500">{prop.address}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center text-xs">
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">
                          Nightly Base
                        </span>
                        <span className="font-black text-slate-900">${prop.pricePerNight}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">
                          Occupancy
                        </span>
                        <span className="font-black text-teal-700">{prop.occupancyRate30d}%</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-bold block">
                          YTD Gross
                        </span>
                        <span className="font-black text-emerald-700">
                          ${prop.monthlyRevenueYTD.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Unit Google Calendar Box */}
                    <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                          <Calendar className="w-4 h-4 text-sky-600" />
                          <span>Unit Booking Google Calendar</span>
                        </div>
                        {prop.googleCalendarSharedWithOwner && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center gap-1">
                            <Share2 className="w-3 h-3" /> Shared
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => requestConnectUnitCalendar(prop)}
                          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px]"
                        >
                          {prop.googleCalendarId ? 'Sync Calendar' : 'Connect Unit Calendar'}
                        </button>

                        {prop.googleCalendarId && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleLoadUnitCalendarEvents(prop)}
                              disabled={!googleToken || loadingCalId === prop.id}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-sky-200 text-sky-900 font-bold text-[11px] flex items-center gap-1 disabled:opacity-50"
                            >
                              {loadingCalId === prop.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3 h-3" />
                              )}
                              <span>Load Live Events</span>
                            </button>
                            <a
                              href={prop.googleCalendarUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center gap-1 ml-auto"
                            >
                              <span>Open Calendar</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>

                      {calEvents && (
                        <div className="pt-2 border-t border-sky-200/70 space-y-1.5">
                          <span className="text-[10px] font-bold uppercase text-sky-800 block">
                            Live Google Calendar Bookings ({calEvents.length}):
                          </span>
                          {calEvents.length === 0 ? (
                            <p className="text-[11px] text-slate-500">
                              No calendar events yet.
                            </p>
                          ) : (
                            calEvents.slice(0, 4).map((ev) => (
                              <div
                                key={ev.id}
                                className="flex items-center justify-between text-[11px] bg-white p-2 rounded-xl border border-sky-100"
                              >
                                <span className="font-bold text-slate-800 truncate">
                                  {ev.summary}
                                </span>
                                <span className="text-slate-500 font-mono shrink-0 ml-2">
                                  {(ev.start?.dateTime || ev.start?.date || '').slice(0, 10)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* Scheduled channel reservations */}
                    <div>
                      <span className="text-xs font-bold text-slate-700 block mb-2">
                        Upcoming Guest Bookings:
                      </span>
                      <div className="space-y-1.5">
                        {prop.channelReservations.map((res, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 border border-slate-100"
                          >
                            <span className="font-semibold text-slate-800">{res.guestName}</span>
                            <span className="text-slate-500 font-mono text-[11px]">
                              {res.startDate} to {res.endDate}
                            </span>
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md text-white"
                              style={{ backgroundColor: res.color }}
                            >
                              {res.channel}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-teal-700">
                  <div className="flex items-center gap-2">
                    {prop.googleDriveFolderUrl ? (
                      <a
                        href={prop.googleDriveFolderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 flex items-center gap-1.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                        <span>Drive Folder</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Smart Locks Verified
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPropertyId(prop.id);
                      setShowBlockStayModal(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 transition-colors"
                  >
                    Block Personal Dates
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Google Meet Links */}
      {meetSessions.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Video className="w-4 h-4 text-sky-600" />
            Your Recent Google Meet Calls
          </h3>
          <div className="space-y-2">
            {meetSessions.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900 block">{m.topic}</span>
                  <span className="text-slate-500 font-mono">Code: {m.meetingCode}</span>
                </div>
                <a
                  href={m.meetingUri}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1"
                >
                  <span>Join Meet</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Maintenance & Quality Inspection Reports */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-teal-600" />
              Recent Maintenance & Quality Inspections
            </h3>
            <p className="text-xs text-slate-500">
              Conducted by our local Ocean City turnover and engineering crew.
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            All Systems Pass
          </span>
        </div>

        <div className="divide-y divide-slate-100 text-xs text-slate-600">
          <div className="py-3 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 block">
                Bi-Annual Coastal HVAC & Heat Pump Tune-up
              </span>
              <span className="text-slate-400">
                The Grand Atlantic Penthouse · Filter replaced & coils cleared
              </span>
            </div>
            <span className="text-emerald-600 font-semibold">Completed Oct 14, 2026</span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 block">
                Smart Lock Battery Refresh & Deadbolt Calibration
              </span>
              <span className="text-slate-400">
                Sunset Bay Marina Retreat · Battery health 100% (Energizer Lithium)
              </span>
            </div>
            <span className="text-emerald-600 font-semibold">Completed Oct 10, 2026</span>
          </div>

          <div className="py-3 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 block">
                Post-Summer Deep Clean & Linen Inventory Audit
              </span>
              <span className="text-slate-400">
                All properties · 100% Egyptian cotton sets stocked
              </span>
            </div>
            <span className="text-emerald-600 font-semibold">Completed Sep 28, 2026</span>
          </div>
        </div>
      </div>

      {/* Block Personal Stay Modal */}
      {showBlockStayModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                Reserve Personal Owner Stay
              </h3>
              <button
                onClick={() => setShowBlockStayModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBlockStay} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Property</label>
                <select
                  value={selectedPropertyId}
                  onChange={(e) => setSelectedPropertyId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-teal-500"
                >
                  {ownedProps.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.neighborhood})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Arrival Date</label>
                  <input
                    type="date"
                    required
                    value={blockStartDate}
                    onChange={(e) => setBlockStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departure Date</label>
                  <input
                    type="date"
                    required
                    value={blockEndDate}
                    onChange={(e) => setBlockEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g. Family Holiday Beach Getaway"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium text-slate-800 focus:outline-teal-500"
                />
              </div>

              <div className="p-3 bg-teal-50 rounded-2xl border border-teal-200 text-teal-800 space-y-1">
                <span className="font-bold block">Instant Channel Lock:</span>
                <span>
                  Submitting will immediately block these dates on Airbnb, VRBO, Booking.com, and OC Rental Pro.
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBlockStayModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-md shadow-teal-600/30"
                >
                  Confirm Owner Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
