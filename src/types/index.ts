export type UserRole = 'guest' | 'owner' | 'manager' | 'cleaner' | 'maintenance';

export type AppTab = 'rentals' | 'trips' | 'dashboard' | 'owner' | 'staff' | 'guide';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  avatar: string;
  ownedPropertyIds?: string[];
  title?: string;
  staffId?: string;
  isActive?: boolean;
  specialty?: string;
}

export type Neighborhood = 
  | 'Downtown Boardwalk'
  | 'Midtown Ocean City'
  | 'North Ocean City'
  | 'West Ocean City'
  | 'Ocean Pines'
  | 'Fenwick Island';

export type PropertyType = 
  | 'Oceanfront Condo'
  | 'Bayfront Townhome'
  | 'Luxury Beachfront House'
  | 'Boardwalk Suite'
  | 'Marina Canal Villa';

export type PropertyStatus = 'active' | 'maintenance' | 'owner_block' | 'winterized';

export interface PropertyImage {
  url: string;
  caption: string;
  category: 'exterior' | 'living' | 'kitchen' | 'master' | 'balcony' | 'amenities';
}

export interface Review {
  id: string;
  guestName: string;
  guestCity: string;
  rating: number;
  date: string;
  comment: string;
  avatar: string;
}

export interface ChannelBooking {
  channel: 'Direct' | 'Airbnb' | 'VRBO' | 'Booking.com' | 'Owner Block';
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  guestName: string;
  color: string;
}

export interface Property {
  id: string;
  name: string;
  tagline: string;
  neighborhood: Neighborhood;
  address: string;
  city: string;
  state: string;
  zip: string;
  type: PropertyType;
  pricePerNight: number;
  cleaningFee: number;
  damageWaiverFee: number;
  bedrooms: number;
  bathrooms: number;
  sleeps: number;
  bedsSummary: string;
  proximityToBeach: string;
  rating: number;
  reviewCount: number;
  isSuperhost: boolean;
  instantBook: boolean;
  status: PropertyStatus;
  images: PropertyImage[];
  amenities: string[];
  description: string;
  highlights: string[];
  houseRules: {
    checkIn: string;
    checkOut: string;
    minAge: number;
    quietHours: string;
    smoking: string;
    pets: string;
  };
  checkInInstructions: {
    smartLockModel: string;
    parkingSpaces: number;
    parkingInstructions: string;
    wifiNetwork: string;
    wifiPassword: string;
    trashLocation: string;
  };
  ownerId: string;
  ownerName: string;
  ownerEmail?: string;
  monthlyRevenueYTD: number;
  occupancyRate30d: number;
  iCalExportUrl: string;
  iCalImportUrl: string;
  lastChannelSync: string;
  unavailableDates: string[]; // ['2026-10-22', '2026-10-23', ...]
  channelReservations: ChannelBooking[];
  reviews: Review[];
  // Google Workspace links per unit
  googleDriveFolderId?: string;
  googleDriveFolderUrl?: string;
  googleCalendarId?: string;
  googleCalendarUrl?: string;
  googleCalendarSharedWithOwner?: boolean;
  googleContractDocId?: string;
  googleContractDocUrl?: string;
  googleContractTitle?: string;
  googleContractStatus?: 'Draft' | 'Pending Owner Review' | 'Active Signed';
  googleContractUpdatedAt?: string;
}

export interface Booking {
  id: string;
  propertyId: string;
  propertyName: string;
  propertyImage: string;
  propertyNeighborhood: Neighborhood;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestsCount: number;
  basePrice: number;
  cleaningFee: number;
  damageProtection: number;
  taxes: number;
  totalAmount: number;
  status: 'confirmed' | 'active_stay' | 'completed' | 'cancelled';
  doorCode: string;
  wifiNetwork: string;
  wifiPassword: string;
  parkingSpotNumber: string;
  paymentMethod: string;
  transactionId: string;
  channel: 'Direct (OC Rental Pro)' | 'Airbnb' | 'VRBO' | 'Booking.com' | 'Owner Stay';
  createdAt: string;
  googleCalendarEventId?: string;
  googleCalendarEventUrl?: string;
}

export type CommunicationAudience = 'guest' | 'owner' | 'cleaner' | 'maintenance' | 'vendor';

export interface AutomatedMessageTemplate {
  id: string;
  audience: CommunicationAudience;
  trigger:
    | 'booking_confirmed'
    | 'owner_booking_notice'
    | 'rental_contract_delivery'
    | 'pre_arrival_3d'
    | 'checkin_morning'
    | 'checkout_eve'
    | 'post_stay_review'
    | 'cleaner_assignment'
    | 'cleaner_checkout_alert'
    | 'maintenance_assignment'
    | 'maintenance_urgent'
    | 'task_completed_notice'
    | 'open_job_available'
    | 'custom';
  title: string;
  channel: 'SMS & Email' | 'Email' | 'SMS' | 'In-App & Email';
  timing: string;
  subject: string;
  bodyTemplate: string;
  isEnabled: boolean;
  lastDispatchedCount: number;
  isSystem?: boolean;
}

export type ContractCategory = 'owner_management' | 'guest_rental' | 'vendor_agreement';

export interface ContractTemplate {
  id: string;
  name: string;
  category: ContractCategory;
  description: string;
  bodyTemplate: string;
  managementFeeDefault?: number;
  isDefault?: boolean;
  updatedAt: string;
}

export type ContactGroupCategory =
  | 'owners'
  | 'guests'
  | 'cleaners'
  | 'maintenance'
  | 'vendors'
  | 'custom';

export interface ContactGroupMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleLabel: string;
  isActive: boolean;
  specialty?: string;
  linkedUserId?: string;
  linkedStaffId?: string;
}

export interface ContactGroup {
  id: string;
  name: string;
  category: ContactGroupCategory;
  description: string;
  isSystem: boolean;
  members: ContactGroupMember[];
  createdAt: string;
}

export interface RoutingRule {
  id: string;
  name: string;
  requestType: 'cleaning' | 'maintenance';
  triggerEvent: 'booking_checkout' | 'manual_request' | 'urgent_issue';
  propertyScope: string; // 'All' or neighborhood/property name
  mode: 'manager_queue' | 'auto_assign_active' | 'open_for_claim';
  targetGroupId: string;
  preferredAssigneeId?: string;
  notifyTemplateId?: string;
  isEnabled: boolean;
}

export interface ManagerActionTask {
  id: string;
  type: 'assign_cleaner' | 'assign_maintenance';
  serviceRequestId: string;
  bookingId?: string;
  propertyId: string;
  propertyName: string;
  dueDate: string;
  title: string;
  description: string;
  status: 'pending' | 'resolved';
  assignedToName?: string;
  createdAt: string;
}

export interface StaffMessage {
  id: string;
  staffId: string;
  staffName: string;
  staffRole: 'cleaner' | 'maintenance';
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  relatedRequestId?: string;
  createdAt: string;
  read: boolean;
}

export interface AppNotification {
  id: string;
  targetUserId: string;
  targetRole: UserRole;
  title: string;
  message: string;
  type: 'assignment' | 'booking' | 'manager_action' | 'message' | 'status_update' | 'open_job' | 'job_claimed';
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface DispatchLogEntry {
  id: string;
  bookingId?: string;
  audience: CommunicationAudience;
  recipientName: string;
  recipientEmail: string;
  templateTitle: string;
  subject: string;
  bodyPreview: string;
  channel: string;
  sentAt: string;
}

export interface ChannelConnection {
  id: string;
  channelName: 'Direct' | 'Airbnb' | 'VRBO' | 'Booking.com';
  status: 'Synced' | 'Syncing' | 'Needs Attention';
  lastSyncTime: string;
  activeListingsCount: number;
  syncFrequency: string;
  color: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: 'Cleaner' | 'Maintenance Tech';
  email: string;
  phone: string;
  specialty: string;
  isActive?: boolean;
  userId?: string;
}

export interface ServiceRequest {
  id: string;
  type: 'cleaning' | 'maintenance';
  propertyId: string;
  propertyName: string;
  propertyAddress?: string;
  doorCode?: string;
  title: string;
  description: string;
  priority: 'Low' | 'Normal' | 'Urgent';
  dueDate: string; // YYYY-MM-DD
  assigneeId?: string;
  assigneeName: string;
  assigneeEmail: string;
  assignmentStatus?: 'unassigned' | 'open_for_claim' | 'assigned';
  workStatus?: 'pending_assignment' | 'open_for_claim' | 'assigned' | 'in_progress' | 'completed';
  status: 'open' | 'completed';
  bookingId?: string;
  source?: 'manual' | 'auto_checkout';
  routedByRule?: string;
  listedForClaimAt?: string;
  claimNotes?: string;
  claimedAt?: string;
  claimedByRole?: 'cleaner' | 'maintenance';
  googleTaskId?: string;
  googleTaskListId?: string;
  emailSentAt?: string;
  gmailMessageId?: string;
  createdAt: string;
}

export interface ExportedSheetRecord {
  id: string;
  title: string;
  spreadsheetId: string;
  spreadsheetUrl: string;
  reportType: 'Full Operations Workbook' | 'Check-Ins & Check-Outs' | 'Guest Directory' | 'Property Metrics';
  rowCount: number;
  createdAt: string;
}

export interface MeetSessionRecord {
  id: string;
  topic: string;
  propertyName?: string;
  participantEmail?: string;
  meetingUri: string;
  meetingCode: string;
  createdAt: string;
  inviteEmailed?: boolean;
}


