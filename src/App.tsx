import React, { useState, useEffect, useMemo } from 'react';
import {
  getStoredProperties,
  saveProperties,
  getStoredBookings,
  saveBookings,
  getStoredMessages,
  saveMessages,
  getStoredContractTemplates,
  saveContractTemplates,
  getStoredContactGroups,
  saveContactGroups,
  getStoredRoutingRules,
  saveRoutingRules,
  getStoredChannels,
  saveChannels,
  getStoredUser,
  saveUser,
  getStoredServiceRequests,
  saveServiceRequests,
  getStoredExportedSheets,
  saveExportedSheets,
  getStoredMeetSessions,
  saveMeetSessions,
  fetchOperationsState,
  triggerBookingConfirmedWorkflow,
  createRoutedServiceRequest,
  listServiceRequestForClaim,
  claimOpenServiceRequest,
  assignServiceRequestToStaff,
  updateServiceRequestWorkStatus,
  updateBackendRoutingRules,
  sendStaffPortalMessage,
  markNotificationRead,
  markAllNotificationsRead,
} from './services/api';
import {
  AppTab,
  Property,
  Booking,
  AutomatedMessageTemplate,
  ContractTemplate,
  ContactGroup,
  ContactGroupMember,
  RoutingRule,
  ManagerActionTask,
  StaffMessage,
  AppNotification,
  DispatchLogEntry,
  ChannelConnection,
  UserProfile,
  ServiceRequest,
  ExportedSheetRecord,
  MeetSessionRecord,
} from './types';
import {
  INITIAL_MANAGER_TASKS,
  INITIAL_STAFF_MESSAGES,
  INITIAL_NOTIFICATIONS,
} from './data/mockData';
import {
  initGoogleAuth,
  googleSignIn,
  googleLogout,
  clearAccessToken,
} from './services/googleAuth';
import {
  ensureUnitGoogleCalendar,
  syncBookingToUnitCalendar,
  WorkspaceAuthError,
} from './services/googleWorkspace';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { PropertySearchAndFilter } from './components/PropertySearchAndFilter';
import { PropertyCard } from './components/PropertyCard';
import { PropertyDetailsModal } from './components/PropertyDetailsModal';
import { SecureCheckoutModal } from './components/SecureCheckoutModal';
import { AIConciergeModal } from './components/AIConciergeModal';
import { MultiPropertyDashboard } from './components/MultiPropertyDashboard';
import { OwnerPortal } from './components/OwnerPortal';
import { GuestTripsPortal } from './components/GuestTripsPortal';
import { StaffPortal } from './components/StaffPortal';
import { OceanCityGuide } from './components/OceanCityGuide';
import { Footer } from './components/Footer';
import {
  WorkspaceConfirmAction,
  WorkspaceConfirmModal,
} from './components/WorkspaceConfirmModal';
import { Sparkles, Heart, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  // Global State
  const [properties, setProperties] = useState<Property[]>(getStoredProperties);
  const [bookings, setBookings] = useState<Booking[]>(getStoredBookings);
  const [messageTemplates, setMessageTemplates] = useState<AutomatedMessageTemplate[]>(
    getStoredMessages
  );
  const [contractTemplates, setContractTemplates] = useState<ContractTemplate[]>(
    getStoredContractTemplates
  );
  const [contactGroups, setContactGroups] = useState<ContactGroup[]>(getStoredContactGroups);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>(getStoredRoutingRules);
  const [channelConnections, setChannelConnections] = useState<ChannelConnection[]>(
    getStoredChannels
  );
  const [currentUser, setCurrentUser] = useState<UserProfile>(getStoredUser);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>(
    getStoredServiceRequests
  );
  const [managerTasks, setManagerTasks] = useState<ManagerActionTask[]>(INITIAL_MANAGER_TASKS);
  const [staffMessages, setStaffMessages] = useState<StaffMessage[]>(INITIAL_STAFF_MESSAGES);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLogEntry[]>([]);
  const [exportedSheets, setExportedSheets] = useState<ExportedSheetRecord[]>(
    getStoredExportedSheets
  );
  const [meetSessions, setMeetSessions] = useState<MeetSessionRecord[]>(
    getStoredMeetSessions
  );

  // Google Workspace Auth State (access token stored strictly in memory)
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Mandatory confirmation dialog for any mutating Google Workspace action
  const [pendingConfirmAction, setPendingConfirmAction] =
    useState<WorkspaceConfirmAction | null>(null);
  const [isExecutingConfirm, setIsExecutingConfirm] = useState(false);

  // Active Main Tab
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const u = getStoredUser();
    if (u.role === 'cleaner' || u.role === 'maintenance') return 'staff';
    if (u.role === 'manager') return 'dashboard';
    if (u.role === 'owner') return 'owner';
    return 'rentals';
  });

  // Favorites
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ocrp_favorites');
      return raw ? JSON.parse(raw) : ['prop-1'];
    } catch {
      return ['prop-1'];
    }
  });

  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);

  // Search & Filter State
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('All');
  const [checkInDate, setCheckInDate] = useState('2026-12-18');
  const [checkOutDate, setCheckOutDate] = useState('2026-12-21');
  const [guestsCount, setGuestsCount] = useState(2);
  const [selectedPropertyType, setSelectedPropertyType] = useState('All');
  const [minBedrooms, setMinBedrooms] = useState(0);
  const [maxPrice, setMaxPrice] = useState(600);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('recommended');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals
  const [selectedPropertyForDetails, setSelectedPropertyForDetails] =
    useState<Property | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<{
    property: Property;
    bookingDetails: {
      checkIn: string;
      checkOut: string;
      nights: number;
      guests: number;
      totalAmount: number;
      basePrice: number;
      cleaningFee: number;
      damageProtection: number;
      taxes: number;
    };
  } | null>(null);

  const [showAIConcierge, setShowAIConcierge] = useState(false);

  // Hydrate backend operations routing state on mount
  useEffect(() => {
    let active = true;
    fetchOperationsState().then((ops) => {
      if (!active) return;
      if (ops.serviceRequests?.length) setServiceRequests(ops.serviceRequests);
      if (ops.managerTasks) setManagerTasks(ops.managerTasks);
      if (ops.routingRules?.length) setRoutingRules(ops.routingRules);
      if (ops.staffMessages) setStaffMessages(ops.staffMessages);
      if (ops.notifications) setNotifications(ops.notifications);
      if (ops.dispatchLogs) setDispatchLogs(ops.dispatchLogs);
    });
    return () => {
      active = false;
    };
  }, []);

  // Initialize Firebase Google Auth listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUserEmail(user.email || user.displayName || 'Connected User');
        setGoogleToken(token);
      },
      () => {
        setGoogleUserEmail(null);
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningInGoogle(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleToken(res.accessToken);
        setGoogleUserEmail(res.user.email || res.user.displayName || 'Connected User');
        setGlobalNotice({
          type: 'success',
          text: `Connected to Google Workspace as ${res.user.email}.`,
        });
      }
    } catch (err) {
      setGlobalNotice({
        type: 'error',
        text:
          err instanceof Error
            ? `Google Sign-In failed: ${err.message}`
            : 'Google Sign-In was cancelled or failed.',
      });
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleToken(null);
    setGoogleUserEmail(null);
    setGlobalNotice({
      type: 'success',
      text: 'Disconnected from Google Workspace.',
    });
  };

  const handleTokenExpired = () => {
    clearAccessToken();
    setGoogleToken(null);
    setGoogleUserEmail(null);
  };

  const handleRequestConfirm = (action: WorkspaceConfirmAction) => {
    setPendingConfirmAction({
      ...action,
      onConfirm: async () => {
        setIsExecutingConfirm(true);
        try {
          await action.onConfirm();
        } finally {
          setIsExecutingConfirm(false);
          setPendingConfirmAction(null);
        }
      },
    });
  };

  // Sync state to local storage (never stores Google access token)
  useEffect(() => {
    saveProperties(properties);
  }, [properties]);

  useEffect(() => {
    saveBookings(bookings);
  }, [bookings]);

  useEffect(() => {
    saveMessages(messageTemplates);
  }, [messageTemplates]);

  useEffect(() => {
    saveContractTemplates(contractTemplates);
  }, [contractTemplates]);

  useEffect(() => {
    saveContactGroups(contactGroups);
  }, [contactGroups]);

  useEffect(() => {
    saveRoutingRules(routingRules);
  }, [routingRules]);

  useEffect(() => {
    saveChannels(channelConnections);
  }, [channelConnections]);

  useEffect(() => {
    saveUser(currentUser);
  }, [currentUser]);

  useEffect(() => {
    saveServiceRequests(serviceRequests);
  }, [serviceRequests]);

  useEffect(() => {
    saveExportedSheets(exportedSheets);
  }, [exportedSheets]);

  useEffect(() => {
    saveMeetSessions(meetSessions);
  }, [meetSessions]);

  useEffect(() => {
    try {
      localStorage.setItem('ocrp_favorites', JSON.stringify(favoriteIds));
    } catch (e) {
      console.error('Error saving favorites', e);
    }
  }, [favoriteIds]);

  // Badge counters
  const pendingManagerAssignCount = useMemo(
    () =>
      serviceRequests.filter(
        (r) =>
          r.assignmentStatus !== 'open_for_claim' &&
          r.workStatus !== 'open_for_claim' &&
          (r.assignmentStatus === 'unassigned' ||
            r.workStatus === 'pending_assignment' ||
            !r.assigneeId)
      ).length,
    [serviceRequests]
  );

  const staffUnreadCount = useMemo(() => {
    if (currentUser.role !== 'cleaner' && currentUser.role !== 'maintenance') return 0;
    return notifications.filter(
      (n) =>
        !n.read &&
        (n.targetUserId === currentUser.id || n.targetRole === currentUser.role)
    ).length;
  }, [notifications, currentUser]);

  // Automated Operations Handlers
  const handleRunBookingWorkflow = async (newBooking: Booking, property: Property) => {
    const guestTemplate = messageTemplates.find(
      (t) => t.audience === 'guest' && t.trigger === 'booking_confirmed' && t.isEnabled
    );
    const ownerTemplate = messageTemplates.find(
      (t) => t.audience === 'owner' && t.trigger === 'owner_booking_notice' && t.isEnabled
    );
    const activeCleaners = contactGroups
      .filter((g) => g.category === 'cleaners')
      .flatMap((g) => g.members)
      .filter((m) => m.isActive)
      .map((m) => ({
        id: m.linkedStaffId || m.id,
        name: m.name,
        email: m.email,
        linkedUserId: m.linkedUserId,
      }));

    try {
      const res = await triggerBookingConfirmedWorkflow({
        booking: newBooking,
        property,
        guestTemplate,
        ownerTemplate,
        activeCleaners,
      });

      setServiceRequests((prev) => [res.cleaningRequest, ...prev]);
      if (res.managerTask) {
        setManagerTasks((prev) => [res.managerTask!, ...prev]);
      }
      if (res.notifications?.length) {
        setNotifications((prev) => [...res.notifications, ...prev]);
      }
      if (res.dispatchEntries?.length) {
        setDispatchLogs((prev) => [...res.dispatchEntries, ...prev]);
      }
      setMessageTemplates((prev) =>
        prev.map((t) =>
          t.id === guestTemplate?.id || t.id === ownerTemplate?.id
            ? { ...t, lastDispatchedCount: t.lastDispatchedCount + 1 }
            : t
        )
      );

      return {
        cleaningDueDate: res.cleaningRequest.dueDate,
        assignedCleanerName:
          res.cleaningRequest.assignmentStatus === 'assigned'
            ? res.cleaningRequest.assigneeName
            : undefined,
        listedForClaim: res.cleaningRequest.assignmentStatus === 'open_for_claim',
        ownerName: property.ownerName,
      };
    } catch (err) {
      console.warn('Backend booking workflow unavailable, applying local fallback:', err);
      const fallbackReq: ServiceRequest = {
        id: `req-chk-${Date.now().toString(36)}`,
        type: 'cleaning',
        propertyId: property.id,
        propertyName: property.name,
        propertyAddress: `${property.address}, ${property.city}, ${property.state}`,
        doorCode: newBooking.doorCode,
        title: `Checkout Cleaning Turnover — Res #${newBooking.id}`,
        description: `Auto-scheduled on guest check-out date (${newBooking.checkOutDate}).`,
        priority: 'Normal',
        dueDate: newBooking.checkOutDate,
        assigneeId: '',
        assigneeName: 'Unassigned (Awaiting Manager)',
        assigneeEmail: '',
        assignmentStatus: 'unassigned',
        workStatus: 'pending_assignment',
        status: 'open',
        bookingId: newBooking.id,
        source: 'auto_checkout',
        createdAt: new Date().toISOString(),
      };
      setServiceRequests((prev) => [fallbackReq, ...prev]);
      return {
        cleaningDueDate: newBooking.checkOutDate,
        ownerName: property.ownerName,
      };
    }
  };

  const handleAssignRequest = async (
    requestId: string,
    member: ContactGroupMember,
    template?: AutomatedMessageTemplate
  ) => {
    const res = await assignServiceRequestToStaff(requestId, {
      assigneeId: member.linkedStaffId || member.id,
      assigneeName: member.name,
      assigneeEmail: member.email,
      linkedUserId: member.linkedUserId,
      customTemplate: template,
    });
    setServiceRequests((prev) =>
      prev.map((r) => (r.id === requestId ? res.serviceRequest : r))
    );
    if (res.managerTasks) setManagerTasks(res.managerTasks);
    if (res.staffMessage) setStaffMessages((prev) => [...prev, res.staffMessage]);
    if (res.notification) setNotifications((prev) => [res.notification, ...prev]);
    if (res.dispatchEntry) setDispatchLogs((prev) => [res.dispatchEntry, ...prev]);
  };

  const handleListForClaim = async (requestId: string, claimNotes?: string) => {
    const res = await listServiceRequestForClaim(requestId, { claimNotes });
    setServiceRequests((prev) =>
      prev.map((r) => (r.id === requestId ? res.serviceRequest : r))
    );
    if (res.managerTasks) setManagerTasks(res.managerTasks);
    if (res.notification) setNotifications((prev) => [res.notification, ...prev]);
    if (res.dispatchEntry) setDispatchLogs((prev) => [res.dispatchEntry, ...prev]);
  };

  const handleStaffClaimRequest = async (requestId: string) => {
    const claimerRole = currentUser.role === 'maintenance' ? 'maintenance' : 'cleaner';
    const res = await claimOpenServiceRequest(requestId, {
      claimerId: currentUser.staffId || currentUser.id,
      claimerUserId: currentUser.id,
      claimerName: currentUser.name,
      claimerEmail: currentUser.email,
      claimerRole,
    });
    setServiceRequests((prev) =>
      prev.map((r) => (r.id === requestId ? res.serviceRequest : r))
    );
    if (res.managerTasks) setManagerTasks(res.managerTasks);
    if (res.staffMessage) setStaffMessages((prev) => [...prev, res.staffMessage]);
    if (res.notifications?.length) setNotifications((prev) => [...res.notifications, ...prev]);
    if (res.dispatchEntry) setDispatchLogs((prev) => [res.dispatchEntry, ...prev]);
  };

  const handleCreateRoutedRequest = async (payload: {
    type: 'cleaning' | 'maintenance';
    propertyId: string;
    title: string;
    description: string;
    priority: 'Low' | 'Normal' | 'Urgent';
    dueDate: string;
    assigneeMember?: ContactGroupMember;
    dispatchMode?: 'auto' | 'direct_assign' | 'open_for_claim';
    claimNotes?: string;
  }) => {
    const prop = properties.find((p) => p.id === payload.propertyId);
    const targetCategory = payload.type === 'cleaning' ? 'cleaners' : 'maintenance';
    const activeCandidates = contactGroups
      .filter((g) => g.category === targetCategory)
      .flatMap((g) => g.members)
      .filter((m) => m.isActive)
      .map((m) => ({
        id: m.linkedStaffId || m.id,
        name: m.name,
        email: m.email,
        linkedUserId: m.linkedUserId,
      }));

    const res = await createRoutedServiceRequest({
      type: payload.type,
      propertyId: payload.propertyId,
      propertyName: prop?.name || 'Ocean City Unit',
      propertyAddress: prop ? `${prop.address}, ${prop.city}, ${prop.state}` : 'Ocean City, MD',
      doorCode: '4481#',
      title: payload.title,
      description: payload.description,
      priority: payload.priority,
      dueDate: payload.dueDate,
      assigneeId: payload.assigneeMember
        ? payload.assigneeMember.linkedStaffId || payload.assigneeMember.id
        : undefined,
      assigneeName: payload.assigneeMember?.name,
      assigneeEmail: payload.assigneeMember?.email,
      activeCandidates,
      dispatchMode: payload.dispatchMode,
      claimNotes: payload.claimNotes,
    });

    setServiceRequests((prev) => [res.serviceRequest, ...prev]);
    if (res.managerTask) setManagerTasks((prev) => [res.managerTask!, ...prev]);
    if (res.notifications?.length) setNotifications((prev) => [...res.notifications, ...prev]);
    if (res.dispatchEntry) setDispatchLogs((prev) => [res.dispatchEntry!, ...prev]);
  };

  const handleSaveRoutingRules = async (rules: RoutingRule[]) => {
    setRoutingRules(rules);
    try {
      await updateBackendRoutingRules(rules);
    } catch (err) {
      console.warn('Could not sync routing rules to backend:', err);
    }
  };

  const handleSendManagerMessage = async (
    staffId: string,
    staffName: string,
    staffRole: 'cleaner' | 'maintenance',
    content: string
  ) => {
    const res = await sendStaffPortalMessage({
      staffId,
      staffName,
      staffRole,
      senderId: 'usr_manager_1',
      senderName: 'Alex Vance',
      senderRole: 'manager',
      content,
    });
    setStaffMessages((prev) => [...prev, res.message]);
    if (res.notification) setNotifications((prev) => [res.notification, ...prev]);
  };

  const handleStaffSendMessage = async (content: string, relatedRequestId?: string) => {
    const staffId = currentUser.staffId || currentUser.id;
    const staffRole = currentUser.role === 'maintenance' ? 'maintenance' : 'cleaner';
    const res = await sendStaffPortalMessage({
      staffId,
      staffName: currentUser.name,
      staffRole,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      content,
      relatedRequestId,
    });
    setStaffMessages((prev) => [...prev, res.message]);
    if (res.notification) setNotifications((prev) => [res.notification, ...prev]);
  };

  const handleStaffUpdateWorkStatus = async (
    requestId: string,
    workStatus: 'assigned' | 'in_progress' | 'completed'
  ) => {
    const res = await updateServiceRequestWorkStatus(requestId, {
      workStatus,
      actorName: currentUser.name,
      actorRole: currentUser.role,
    });
    setServiceRequests((prev) =>
      prev.map((r) => (r.id === requestId ? res.serviceRequest : r))
    );
    if (res.notification) setNotifications((prev) => [res.notification!, ...prev]);
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await markNotificationRead(id);
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.targetUserId === currentUser.id || n.targetRole === currentUser.role
          ? { ...n, read: true }
          : n
      )
    );
    await markAllNotificationsRead(currentUser.id, currentUser.role);
  };

  // Favorites Toggle
  const toggleFavorite = (propertyId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId]
    );
  };

  const handleToggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const resetFilters = () => {
    setSelectedNeighborhood('All');
    setSelectedPropertyType('All');
    setMinBedrooms(0);
    setMaxPrice(600);
    setSelectedAmenities([]);
    setShowOnlyFavorites(false);
  };

  const hasActiveFilters =
    selectedNeighborhood !== 'All' ||
    selectedPropertyType !== 'All' ||
    minBedrooms > 0 ||
    maxPrice < 600 ||
    selectedAmenities.length > 0 ||
    showOnlyFavorites;

  // Filtered & Sorted Properties
  const filteredProperties = useMemo(() => {
    return properties
      .filter((p) => {
        if (selectedNeighborhood !== 'All' && p.neighborhood !== selectedNeighborhood) {
          return false;
        }
        if (selectedPropertyType !== 'All' && p.type !== selectedPropertyType) {
          return false;
        }
        if (guestsCount > 1 && p.sleeps < guestsCount) {
          return false;
        }
        if (minBedrooms > 0 && p.bedrooms < minBedrooms) {
          return false;
        }
        if (p.pricePerNight > maxPrice) {
          return false;
        }
        if (selectedAmenities.length > 0) {
          const hasAll = selectedAmenities.every((req) => p.amenities.includes(req));
          if (!hasAll) return false;
        }
        if (showOnlyFavorites && !favoriteIds.includes(p.id)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.pricePerNight - b.pricePerNight;
        if (sortBy === 'price_desc') return b.pricePerNight - a.pricePerNight;
        if (sortBy === 'rating_desc') return b.rating - a.rating;
        if (sortBy === 'bedrooms_desc') return b.bedrooms - a.bedrooms;
        return 0;
      });
  }, [
    properties,
    selectedNeighborhood,
    selectedPropertyType,
    guestsCount,
    minBedrooms,
    maxPrice,
    selectedAmenities,
    showOnlyFavorites,
    favoriteIds,
    sortBy,
  ]);

  // Instant booking trigger directly from card
  const handleInstantBookFromCard = (property: Property) => {
    const nights = 3;
    const basePrice = property.pricePerNight * nights;
    const cleaningFee = property.cleaningFee;
    const damageProtection = property.damageWaiverFee;
    const subtotal = basePrice + cleaningFee + damageProtection;
    const taxes = Number((subtotal * 0.11).toFixed(2));
    const totalAmount = Number((subtotal + taxes).toFixed(2));

    setCheckoutTarget({
      property,
      bookingDetails: {
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights,
        guests: guestsCount,
        basePrice,
        cleaningFee,
        damageProtection,
        taxes,
        totalAmount,
      },
    });
  };

  const handleBookingConfirmed = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);

    setProperties((prev) =>
      prev.map((p) => {
        if (p.id === newBooking.propertyId) {
          return {
            ...p,
            channelReservations: [
              ...p.channelReservations,
              {
                channel: 'Direct' as const,
                startDate: newBooking.checkInDate,
                endDate: newBooking.checkOutDate,
                guestName: newBooking.guestName,
                color: '#0ea5e9',
              },
            ],
            unavailableDates: [
              ...p.unavailableDates,
              newBooking.checkInDate,
              newBooking.checkOutDate,
            ],
          };
        }
        return p;
      })
    );
  };

  // Explicit user-confirmed Google Calendar booking sync from checkout confirmation
  const handleRequestSyncBookingToCalendar = (booking: Booking, property: Property) => {
    if (!googleToken) {
      setGlobalNotice({
        type: 'error',
        text: 'Sign in with Google first to sync bookings to Google Calendar.',
      });
      return;
    }

    handleRequestConfirm({
      title: 'Sync Reservation to Unit Google Calendar',
      serviceBadges: ['Google Calendar'],
      description: `Add reservation #${booking.id} (${booking.guestName}) to the dedicated Google Calendar for "${property.name}" so the owner sees it immediately.`,
      details: [
        `Ensure unit calendar exists: "OC Rental Pro - ${property.name}"`,
        ...(property.ownerEmail
          ? [`Ensure read access is shared with owner: ${property.ownerEmail}`]
          : []),
        `Add event: ${booking.checkInDate} (4:00 PM) → ${booking.checkOutDate} (10:00 AM)`,
      ],
      confirmLabel: 'Sync Booking to Calendar',
      onConfirm: async () => {
        try {
          const cal = await ensureUnitGoogleCalendar(googleToken, property);
          const ev = await syncBookingToUnitCalendar(
            googleToken,
            cal.calendarId,
            booking,
            property
          );
          setProperties((prev) =>
            prev.map((p) =>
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
          setBookings((prev) =>
            prev.map((b) =>
              b.id === booking.id
                ? {
                    ...b,
                    googleCalendarEventId: ev.eventId,
                    googleCalendarEventUrl: ev.eventUrl,
                  }
                : b
            )
          );
          setGlobalNotice({
            type: 'success',
            text: `Booking #${booking.id} added to "${property.name}" Google Calendar.`,
          });
        } catch (err) {
          if (err instanceof WorkspaceAuthError) {
            handleTokenExpired();
          }
          setGlobalNotice({
            type: 'error',
            text:
              err instanceof Error
                ? err.message
                : 'Failed to sync booking to Google Calendar.',
          });
        }
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* Navbar with Role Switcher, Google Sign-In & AI Concierge trigger */}
      <Navbar
        currentUser={currentUser}
        onSelectUser={setCurrentUser}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAIConcierge={() => setShowAIConcierge(true)}
        favoriteIds={favoriteIds}
        onOpenFavorites={() => {
          setActiveTab('rentals');
          setShowOnlyFavorites(true);
        }}
        googleUserEmail={googleUserEmail}
        isSigningInGoogle={isSigningInGoogle}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        pendingManagerAssignCount={pendingManagerAssignCount}
        staffUnreadCount={staffUnreadCount}
      />

      {/* Global Toast Notice */}
      {globalNotice && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              globalNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {globalNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{globalNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalNotice(null)}
              className="underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Views */}
      <main className="flex-1">
        {/* TAB 1: Vacation Rentals Front Facing Site */}
        {activeTab === 'rentals' && (
          <div>
            <HeroBanner
              selectedNeighborhood={selectedNeighborhood}
              setSelectedNeighborhood={setSelectedNeighborhood}
              checkInDate={checkInDate}
              setCheckInDate={setCheckInDate}
              checkOutDate={checkOutDate}
              setCheckOutDate={setCheckOutDate}
              guestsCount={guestsCount}
              setGuestsCount={setGuestsCount}
              selectedPropertyType={selectedPropertyType}
              setSelectedPropertyType={setSelectedPropertyType}
              onSearch={() => {}}
              onOpenAIConcierge={() => setShowAIConcierge(true)}
              onToggleAmenity={handleToggleAmenity}
              selectedAmenities={selectedAmenities}
            />

            <PropertySearchAndFilter
              totalResults={filteredProperties.length}
              minBedrooms={minBedrooms}
              setMinBedrooms={setMinBedrooms}
              maxPrice={maxPrice}
              setMaxPrice={setMaxPrice}
              selectedPropertyType={selectedPropertyType}
              setSelectedPropertyType={setSelectedPropertyType}
              selectedAmenities={selectedAmenities}
              onToggleAmenity={handleToggleAmenity}
              sortBy={sortBy}
              setSortBy={setSortBy}
              viewMode={viewMode}
              setViewMode={setViewMode}
              onResetFilters={resetFilters}
              hasActiveFilters={hasActiveFilters}
            />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
              {showOnlyFavorites && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs sm:text-sm text-rose-800 font-semibold">
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                    <span>Viewing your Saved Favorites ({filteredProperties.length})</span>
                  </div>
                  <button
                    onClick={() => setShowOnlyFavorites(false)}
                    className="underline text-rose-700 hover:text-rose-900"
                  >
                    Show all rentals
                  </button>
                </div>
              )}

              {filteredProperties.length > 0 ? (
                <div
                  className={
                    viewMode === 'grid'
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
                      : 'flex flex-col gap-6'
                  }
                >
                  {filteredProperties.map((prop) => (
                    <PropertyCard
                      key={prop.id}
                      property={prop}
                      viewMode={viewMode}
                      onSelectProperty={setSelectedPropertyForDetails}
                      onInstantBook={handleInstantBookFromCard}
                      isFavorite={favoriteIds.includes(prop.id)}
                      onToggleFavorite={toggleFavorite}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-lg mx-auto">
                  <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <RotateCcw className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800">
                    No Matching Properties Found
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Try broadening your price range, reducing required bedrooms, or resetting your amenity filters.
                  </p>
                  <button
                    onClick={resetFilters}
                    className="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm transition-colors"
                  >
                    Reset All Filters
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Guest Trips Portal */}
        {activeTab === 'trips' && (
          <GuestTripsPortal
            currentUser={currentUser}
            bookings={bookings}
            properties={properties}
            onSelectProperty={setSelectedPropertyForDetails}
            onOpenAIConcierge={() => setShowAIConcierge(true)}
          />
        )}

        {/* TAB 3: Multi-Property Management Dashboard + Contracts + Groups + Routing + Google Workspace */}
        {activeTab === 'dashboard' && (
          <MultiPropertyDashboard
            properties={properties}
            onUpdateProperties={setProperties}
            bookings={bookings}
            onUpdateBookings={setBookings}
            messageTemplates={messageTemplates}
            onUpdateMessageTemplates={setMessageTemplates}
            contractTemplates={contractTemplates}
            onUpdateContractTemplates={setContractTemplates}
            contactGroups={contactGroups}
            onUpdateContactGroups={setContactGroups}
            channelConnections={channelConnections}
            onUpdateChannelConnections={setChannelConnections}
            onSelectPropertyToView={setSelectedPropertyForDetails}
            googleUserEmail={googleUserEmail}
            googleToken={googleToken}
            isSigningInGoogle={isSigningInGoogle}
            onGoogleSignIn={handleGoogleSignIn}
            onTokenExpired={handleTokenExpired}
            onRequestConfirm={handleRequestConfirm}
            serviceRequests={serviceRequests}
            onUpdateServiceRequests={setServiceRequests}
            managerTasks={managerTasks}
            routingRules={routingRules}
            staffMessages={staffMessages}
            dispatchLogs={dispatchLogs}
            onAssignRequest={handleAssignRequest}
            onListForClaim={handleListForClaim}
            onCreateRequest={handleCreateRoutedRequest}
            onSaveRoutingRules={handleSaveRoutingRules}
            onSendManagerMessage={handleSendManagerMessage}
            exportedSheets={exportedSheets}
            onUpdateExportedSheets={setExportedSheets}
            meetSessions={meetSessions}
            onUpdateMeetSessions={setMeetSessions}
          />
        )}

        {/* TAB 4: Owner Portal with Google Docs Contracts & Unit Google Calendar */}
        {activeTab === 'owner' && (
          <OwnerPortal
            currentUser={currentUser}
            properties={properties}
            onUpdateProperties={setProperties}
            bookings={bookings}
            onUpdateBookings={setBookings}
            googleUserEmail={googleUserEmail}
            googleToken={googleToken}
            isSigningInGoogle={isSigningInGoogle}
            onGoogleSignIn={handleGoogleSignIn}
            onTokenExpired={handleTokenExpired}
            onRequestConfirm={handleRequestConfirm}
            meetSessions={meetSessions}
            onUpdateMeetSessions={setMeetSessions}
          />
        )}

        {/* TAB 5: Cleaner & Maintenance Tech Field Staff Portal */}
        {activeTab === 'staff' && (
          <StaffPortal
            currentUser={currentUser}
            properties={properties}
            serviceRequests={serviceRequests}
            staffMessages={staffMessages}
            notifications={notifications}
            onUpdateWorkStatus={handleStaffUpdateWorkStatus}
            onClaimRequest={handleStaffClaimRequest}
            onSendMessage={handleStaffSendMessage}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
          />
        )}

        {/* TAB 6: Ocean City Local Guide */}
        {activeTab === 'guide' && (
          <OceanCityGuide
            onSelectNeighborhoodFilter={(neighborhood) => {
              setSelectedNeighborhood(neighborhood);
              setActiveTab('rentals');
            }}
            onOpenAIConcierge={() => setShowAIConcierge(true)}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenAIConcierge={() => setShowAIConcierge(true)}
        onSelectTab={setActiveTab}
      />

      {/* Floating Beach Concierge AI Trigger */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setShowAIConcierge(true)}
          className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-teal-600 via-sky-600 to-teal-700 text-white font-extrabold text-xs sm:text-sm shadow-xl shadow-teal-700/30 hover:scale-105 active:scale-95 transition-all"
        >
          <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
          <span>Ask OC Beach Concierge</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
        </button>
      </div>

      {/* Property Details Modal */}
      {selectedPropertyForDetails && (
        <PropertyDetailsModal
          property={selectedPropertyForDetails}
          isFavorite={favoriteIds.includes(selectedPropertyForDetails.id)}
          onToggleFavorite={toggleFavorite}
          onClose={() => setSelectedPropertyForDetails(null)}
          onProceedToCheckout={(property, bookingDetails) => {
            setSelectedPropertyForDetails(null);
            setCheckoutTarget({ property, bookingDetails });
          }}
        />
      )}

      {/* Secure Checkout & Payment Modal */}
      {checkoutTarget && (
        <SecureCheckoutModal
          property={checkoutTarget.property}
          bookingDetails={checkoutTarget.bookingDetails}
          currentUser={currentUser}
          onClose={() => setCheckoutTarget(null)}
          onBookingConfirmed={handleBookingConfirmed}
          onGoToTrips={() => {
            setCheckoutTarget(null);
            setActiveTab('trips');
          }}
          hasGoogleWorkspace={Boolean(googleToken)}
          onRequestSyncBookingToCalendar={handleRequestSyncBookingToCalendar}
          onRunBookingWorkflow={handleRunBookingWorkflow}
        />
      )}

      {/* Salty Sandy AI Concierge Drawer */}
      {showAIConcierge && (
        <AIConciergeModal
          availableProperties={properties}
          onClose={() => setShowAIConcierge(false)}
          onSelectProperty={setSelectedPropertyForDetails}
        />
      )}

      {/* Mandatory User Confirmation Modal for all Google Workspace mutations */}
      <WorkspaceConfirmModal
        action={pendingConfirmAction}
        isExecuting={isExecutingConfirm}
        onClose={() => {
          if (!isExecutingConfirm) setPendingConfirmAction(null);
        }}
      />
    </div>
  );
}

