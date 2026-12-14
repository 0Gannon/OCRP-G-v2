import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json());

// Initialize Gemini SDK with User-Agent telemetry
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.error('Failed to initialize GoogleGenAI client:', err);
  }
}

// Ocean City AI Vacation Concierge Endpoint
app.post('/api/gemini/concierge', async (req: Request, res: Response) => {
  try {
    const { messages, userPreferences, availableProperties } = req.body;
    const lastUserMessage = messages && messages.length > 0 ? messages[messages.length - 1].content : '';

    const propertiesContext = availableProperties && Array.isArray(availableProperties)
      ? availableProperties.map((p: any) => 
          `- ID: "${p.id}", Name: "${p.name}", Neighborhood: "${p.neighborhood}", Type: "${p.type}", Bedrooms: ${p.bedrooms}, Sleeps: ${p.sleeps}, Nightly Rate: $${p.pricePerNight}, Proximity: "${p.proximityToBeach}", Top Amenities: ${p.amenities?.slice(0, 4).join(', ')}, Rating: ${p.rating}★ (${p.reviewCount} reviews)`
        ).join('\n')
      : 'Various beachfront condos, luxury villas, and bayfront townhomes available in Ocean City, MD.';

    const systemInstruction = `You are "Salty Sandy", the expert local AI Vacation Concierge for OC Rental Pro in Ocean City, Maryland and surrounding coastal communities (Fenwick Island, Bethany Beach, West Ocean City, Ocean Pines).
Your goal is to give guests friendly, authentic, hyper-local Ocean City vacation advice and recommend the best matching properties from the OC Rental Pro catalog.

Key Local Ocean City Knowledge:
- Downtown & Boardwalk (Inlet to 27th St): Heart of the action, Thrashers Fries, Fisher's Popcorn, Trimper's Rides, Jolly Roger at the Pier, inlet fishing, surfing beach, lively energy.
- Midtown OC (28th St to 90th St): Convention Center, Seacrets "Jamaica USA", Fager's Island sunsets, Macky's Bayside, Fish Tales, central location, easy beach strolls.
- North Ocean City (91st St to 146th St & Delaware line): Quieter, family-friendly high-rises (Carousel, Golden Sands), Northside Park (fireworks, crabbing pier, kayak launches, Sundae in the Park).
- West Ocean City: Marinas, fishing charters, commercial harbor, world-class seafood (Harborside - home of the original Orange Crush, Sunset Grille), Tanger Outlets.
- Ocean Pines: Peaceful coastal wooded community 10 mins from beach, golf course, yacht club, community pools, great for large families seeking tranquility.
- Surrounding: Assateague Island National Seashore (famous wild ponies, pristine beaches), Fenwick Island & Bethany Beach (laid-back coastal Delaware towns).

Current Active Properties in OC Rental Pro inventory:
${propertiesContext}

Guidelines:
1. Be warm, enthusiastic, and knowledgeable like a premier local beach host.
2. When answering recommendations, explicitly mention 1 to 3 matching properties by name from the list above, explain why they suit the guest's group size, vibe, and location preference.
3. Include real local tips (e.g. best sunset spot, avoiding coastal highway traffic, Orange Crushes, Boardwalk morning bike rides before 11 AM, free summer events).
4. Keep answers concise, engaging, and well-structured with bullet points where helpful.
5. If the guest asks about booking, reassure them that they can book directly right here with 0% OTA service fees, instant confirmation, keyless smart check-in, and 24/7 local team support.`;

    if (ai && process.env.GEMINI_API_KEY) {
      // Build conversation history for Gemini
      const conversationHistory = (messages || []).map((m: any) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: conversationHistory.length > 0 ? conversationHistory : [{ role: 'user', parts: [{ text: lastUserMessage || 'Hello! Tell me about vacationing in Ocean City, MD' }] }],
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });

      const replyText = response.text || "Welcome to Ocean City, MD! How can I help you plan your beach getaway today?";
      return res.json({ reply: replyText, source: 'gemini-3.8-flash' });
    } else {
      // Intelligent fallback when API key is not configured or in development without key
      const query = (lastUserMessage || '').toLowerCase();
      let fallbackReply = '';

      if (query.includes('family') || query.includes('kid') || query.includes('children')) {
        fallbackReply = `Welcome to Ocean City, MD! For families, we highly recommend North Ocean City (around 90th to 146th St) or Midtown!
        
Top property recommendations for families:
• **The Sandcastle Luxury Bayfront Villa** (West OC / Bayfront) - Spacious with community pool & sunset deck.
• **Carousel Coastline High-Rise Suite** (North OC / 118th St) - Direct oceanfront with indoor ice rink, ocean view heated pool, and proximity to Northside Park.

Local Family Highlights:
- Don't miss **Northside Park** on 125th St for crabbing piers, walking trails, and Sunday ice cream concerts.
- Morning Boardwalk bike rentals (ride from Inlet to 27th St before 11 AM).
- Famous Fisher's Caramel Popcorn and Thrasher's Cider Vinegar Boardwalk Fries!`;
      } else if (query.includes('boardwalk') || query.includes('inlet') || query.includes('downtown')) {
        fallbackReply = `Looking to be in the center of the action? Downtown Ocean City around the historic Boardwalk is unbeatable!
        
Recommended Property:
• **Boardwalk Bliss Oceanfront Penthouse** (14th St & Boardwalk) - Step straight onto the wooden boardwalk, panoramic Atlantic views, and 2 assigned garage parking spaces.

Local Boardwalk Insider Tips:
- Best breakfast: **Ocean City Harrison's Harbor Watch** or **Alaska Stand** funnel cakes.
- Sunset drinks: Watch the charter boats return to the Ocean City Fishing Center or Sunset Marina.
- Surfing is permitted at designated rotating beaches daily!`;
      } else if (query.includes('pet') || query.includes('dog')) {
        fallbackReply = `Bringing your four-legged family member along? We have pet-welcoming homes in West OC and Ocean Pines!
        
Recommended Property:
• **Sunset Bay Retreat & Private Pier** (West Ocean City / Isle of Wight) - Huge fenced lawn, boat slip, dog-friendly bayside patio.

Local Pet Rules in OC:
- Dogs are permitted on the Ocean City beach and Boardwalk anytime between October 1st and April 30th!
- In summer, visit the **Ocean City Dog Playground** at 94th Street bayside or take a short trip to Assateague Island National Seashore (bayside designated dog areas).`;
      } else if (query.includes('couple') || query.includes('romantic') || query.includes('anniversary')) {
        fallbackReply = `For a romantic coastal retreat in Ocean City:
        
Recommended Property:
• **The Dunes Edge Oceanfront Penthouse** (Midtown 74th St) - Private top-floor oceanfront balcony, jacuzzi tub, stunning sunrise views over the Atlantic.

Romantic Itinerary Ideas:
- Sunset dinner at **Fager's Island** (celebrating sunset with the 1812 Overture) or **The Liquid Asset** dockside.
- Day excursion to **Assateague Island** to see the wild horses and quiet nature trails.
- Cocktails at **Ropewalk** on the bay with toes in the sand firepits.`;
      } else {
        fallbackReply = `Welcome to OC Rental Pro! I'm your local Ocean City vacation specialist. Whether you're dreaming of an oceanfront condo with sunrise balconies, a bayfront retreat with boat dock, or a Boardwalk penthouse, we have the premier managed rentals in OC.
        
Popular favorites right now:
• **Boardwalk Bliss Oceanfront Penthouse** (Downtown / Boardwalk) - $389/night
• **The Dunes Edge Oceanfront Penthouse** (Midtown / 74th St) - $320/night
• **Sunset Bay Retreat & Private Pier** (West OC / Marina) - $410/night
• **Carousel Coastline High-Rise Suite** (North OC / 118th St) - $275/night

What kind of getaway are you planning? Tell me your preferred dates, group size, or favorite amenities (pet friendly, oceanfront, pool, boat dock)!`;
      }

      return res.json({ reply: fallbackReply, source: 'local-concierge' });
    }
  } catch (error: any) {
    console.error('Error generating AI concierge response:', error);
    return res.status(500).json({ 
      error: 'Failed to generate recommendation',
      reply: "Ocean City is ready for you! Feel free to browse our direct oceanfront condos and bayfront retreats above, or filter by your travel dates."
    });
  }
});

// Channel Manager iCal Sync Endpoint
app.post('/api/sync/ical', (req: Request, res: Response) => {
  const { propertyId, channel, icalUrl } = req.body;
  
  // Return simulated sync confirmation
  return res.json({
    success: true,
    propertyId,
    channel: channel || 'Airbnb',
    lastSyncTimestamp: new Date().toISOString(),
    importedReservationsCount: Math.floor(Math.random() * 4) + 1,
    syncStatus: 'Active & Verified',
    message: `Successfully synchronized ${channel || 'channel'} calendar feed for property #${propertyId || 'all'}. Anti-double-booking locks are engaged.`,
  });
});

// Automated Communication Trigger Endpoint
app.post('/api/communications/send', (req: Request, res: Response) => {
  const { templateId, guestName, guestPhone, guestEmail, propertyName, checkInDate, doorCode } = req.body;
  
  return res.json({
    success: true,
    deliveryId: `DEL-${Date.now().toString(36).toUpperCase()}`,
    status: 'Delivered',
    timestamp: new Date().toISOString(),
    channels: ['SMS', 'Email'],
    recipient: {
      name: guestName || 'Sarah Jenkins',
      email: guestEmail || 'guest@example.com',
      phone: guestPhone || '+1 (410) 555-0199',
    },
    messageSummary: `Dispatched "${templateId || 'Pre-Arrival Door Code'}" to ${guestName || 'Guest'} for ${propertyName || 'OC Rental Pro Property'}. Door Code: ${doorCode || '8392#'}`,
  });
});

// Secure Payment Processing Simulator Endpoint
app.post('/api/payments/process', (req: Request, res: Response) => {
  const { propertyId, amount, guestDetails, stayDetails, paymentMethod } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Invalid payment amount' });
  }

  // Generate real-looking confirmation
  const bookingId = `OCRP-${Math.floor(100000 + Math.random() * 900000)}`;
  const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

  return res.json({
    success: true,
    bookingId,
    transactionId,
    amount,
    currency: 'USD',
    status: 'Paid & Confirmed',
    timestamp: new Date().toISOString(),
    doorCode: `${Math.floor(1000 + Math.random() * 9000)}#`,
    paymentMethod: paymentMethod?.type || 'Credit Card (Stripe Verified)',
    confirmationEmailSent: true,
  });
});

// =========================================================================
// AUTOMATED OPERATIONS BACKEND: ROUTING, MANAGER QUEUE, STAFF PORTAL & LOGS
// =========================================================================

interface OpsState {
  serviceRequests: any[];
  managerTasks: any[];
  routingRules: any[];
  staffMessages: any[];
  notifications: any[];
  dispatchLogs: any[];
}

const OPS_STATE_FILE = path.resolve(__dirname, '.ocrp-ops-state.json');

const STAFF_USER_MAP: Record<string, { userId: string; role: 'cleaner' | 'maintenance'; name: string; email: string }> = {
  'staff-clean-1': { userId: 'usr_cleaner_1', role: 'cleaner', name: 'Maria Gonzalez', email: 'maria.clean@ocrentalpro.com' },
  'staff-clean-2': { userId: 'usr_cleaner_2', role: 'cleaner', name: 'Hannah Kowalski', email: 'hannah.clean@ocrentalpro.com' },
  'staff-maint-1': { userId: 'usr_maint_1', role: 'maintenance', name: 'Ray Donovan', email: 'ray.tech@ocrentalpro.com' },
  'staff-maint-2': { userId: 'usr_maint_2', role: 'maintenance', name: 'Devon Brooks', email: 'devon.tech@ocrentalpro.com' },
};

function sanitizeText(input: unknown, maxLen = 2000): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function renderTemplateTokens(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

function createInitialOpsState(): OpsState {
  return {
    serviceRequests: [
      {
        id: 'req-101',
        type: 'cleaning',
        propertyId: 'prop-1',
        propertyName: 'The Grand Atlantic Penthouse',
        propertyAddress: '1401 Boardwalk, Suite 801, Ocean City, MD',
        doorCode: '8392#',
        title: 'Post-Departure Full Turnover & Linen Refresh',
        description:
          'Full 3BR/3BA sanitization, oceanfront glass doors polish, restock welcome beach kit and kitchen starter pack prior to 4:00 PM check-in.',
        priority: 'Urgent',
        dueDate: '2026-12-15',
        assigneeId: 'staff-clean-1',
        assigneeName: 'Maria Gonzalez',
        assigneeEmail: 'maria.clean@ocrentalpro.com',
        assignmentStatus: 'assigned',
        workStatus: 'assigned',
        status: 'open',
        source: 'auto_checkout',
        bookingId: 'OCRP-748921',
        createdAt: '2026-12-13T10:30:00Z',
      },
      {
        id: 'req-102',
        type: 'maintenance',
        propertyId: 'prop-3',
        propertyName: 'Sunset Bay Marina Retreat & Pier',
        propertyAddress: '12848 Sunset Ave, Marina Slip #14, Ocean City, MD',
        doorCode: '4920#',
        title: 'Hot Tub Chemical Balance & Smart Lock Battery Check',
        description:
          'Check bromine levels on 7-person bayside spa, test GFCI breaker, and verify August Smart Deadbolt battery level is above 80%.',
        priority: 'Normal',
        dueDate: '2026-12-16',
        assigneeId: 'staff-maint-2',
        assigneeName: 'Devon Brooks',
        assigneeEmail: 'devon.tech@ocrentalpro.com',
        assignmentStatus: 'assigned',
        workStatus: 'in_progress',
        status: 'open',
        source: 'manual',
        createdAt: '2026-12-13T11:15:00Z',
      },
      {
        id: 'req-103',
        type: 'cleaning',
        propertyId: 'prop-2',
        propertyName: 'Carousel Coastline High-Rise Suite',
        propertyAddress: '11700 Coastal Hwy, Unit 1404, Ocean City, MD',
        doorCode: '7193#',
        title: 'Checkout Cleaning Turnover — Res #OCRP-301928',
        description:
          'Auto-scheduled upon booking confirmation for David Henderson check-out. Full 2BR/2BA turnover, balcony sweep, and linen staging required between 10:00 AM and 3:30 PM.',
        priority: 'Normal',
        dueDate: '2026-12-18',
        assigneeId: '',
        assigneeName: 'Unassigned (Awaiting Manager)',
        assigneeEmail: '',
        assignmentStatus: 'unassigned',
        workStatus: 'pending_assignment',
        status: 'open',
        source: 'auto_checkout',
        bookingId: 'OCRP-301928',
        routedByRule: 'Booking Checkout → Unassigned Turnover + Manager Assign Task',
        createdAt: '2026-12-13T12:00:00Z',
      },
      {
        id: 'req-104',
        type: 'cleaning',
        propertyId: 'prop-4',
        propertyName: 'Dunes Edge Oceanfront Penthouse',
        propertyAddress: '7401 Atlantic Ave, Unit 302, Ocean City, MD',
        doorCode: '6142#',
        title: 'Mid-Stay Refresh & Oceanfront Glass Detail',
        description:
          'Flexible mid-stay linen swap, bathroom refresh, and sliding glass door salt-spray wipe down. Flexible arrival window between 11:00 AM and 2:00 PM.',
        priority: 'Normal',
        dueDate: '2026-12-19',
        assigneeId: '',
        assigneeName: 'Open for Claim (Job Board)',
        assigneeEmail: '',
        assignmentStatus: 'open_for_claim',
        workStatus: 'open_for_claim',
        status: 'open',
        source: 'manual',
        routedByRule: 'Manager Listed on Open Job Board',
        listedForClaimAt: '2026-12-13T13:10:00Z',
        claimNotes: '$145 flat refresh pay · Flexible 11 AM – 2 PM arrival window',
        createdAt: '2026-12-13T13:10:00Z',
      },
      {
        id: 'req-105',
        type: 'maintenance',
        propertyId: 'prop-6',
        propertyName: 'Pine Isle Coastal Pine Villa',
        propertyAddress: '42 Pine Forest Dr, Ocean Pines, MD',
        doorCode: '5098#',
        title: 'Screened Porch Latch & Exterior Hose Bib Inspection',
        description:
          'Tighten cedar screen door latch, replace weathered exterior hose bib washer, and verify thermostat batteries before weekend arrival.',
        priority: 'Normal',
        dueDate: '2026-12-19',
        assigneeId: '',
        assigneeName: 'Open for Claim (Job Board)',
        assigneeEmail: '',
        assignmentStatus: 'open_for_claim',
        workStatus: 'open_for_claim',
        status: 'open',
        source: 'manual',
        routedByRule: 'Manager Listed on Open Job Board',
        listedForClaimAt: '2026-12-13T13:25:00Z',
        claimNotes: 'Anytime before 3 PM · Standard parts on truck',
        createdAt: '2026-12-13T13:25:00Z',
      },
    ],
    managerTasks: [
      {
        id: 'mtask-101',
        type: 'assign_cleaner',
        serviceRequestId: 'req-103',
        bookingId: 'OCRP-301928',
        propertyId: 'prop-2',
        propertyName: 'Carousel Coastline High-Rise Suite',
        dueDate: '2026-12-18',
        title: 'Assign Cleaner for Checkout Turnover (Carousel 1404)',
        description:
          'Booking #OCRP-301928 checks out on 2026-12-18 at 10:00 AM. Select an active cleaner from the Active Cleaners group to dispatch.',
        status: 'pending',
        createdAt: '2026-12-13T12:00:00Z',
      },
    ],
    routingRules: [
      {
        id: 'rule-checkout-clean',
        name: 'Booking Checkout → Unassigned Turnover + Manager Assign Task',
        requestType: 'cleaning',
        triggerEvent: 'booking_checkout',
        propertyScope: 'All',
        mode: 'manager_queue',
        targetGroupId: 'grp-cleaners',
        notifyTemplateId: 'tmpl-cleaner-assign',
        isEnabled: true,
      },
      {
        id: 'rule-maint-standard',
        name: 'Standard Maintenance Request → Manager Assignment Queue',
        requestType: 'maintenance',
        triggerEvent: 'manual_request',
        propertyScope: 'All',
        mode: 'manager_queue',
        targetGroupId: 'grp-maintenance',
        notifyTemplateId: 'tmpl-maint-assign',
        isEnabled: true,
      },
      {
        id: 'rule-maint-urgent',
        name: 'Urgent Repair / Lockout → Auto-Assign Active Maintenance Tech',
        requestType: 'maintenance',
        triggerEvent: 'urgent_issue',
        propertyScope: 'All',
        mode: 'auto_assign_active',
        targetGroupId: 'grp-maintenance',
        preferredAssigneeId: 'staff-maint-1',
        notifyTemplateId: 'tmpl-maint-urgent',
        isEnabled: true,
      },
    ],
    staffMessages: [
      {
        id: 'smsg-1',
        staffId: 'staff-clean-1',
        staffName: 'Maria Gonzalez',
        staffRole: 'cleaner',
        senderId: 'usr_manager_1',
        senderName: 'Alex Vance',
        senderRole: 'manager',
        content:
          'Hi Maria — The Grand Atlantic Penthouse turnover on Dec 15 has a VIP family checking in at 4:00 PM sharp. Please leave the extra beach towels on the master king bed.',
        relatedRequestId: 'req-101',
        createdAt: '2026-12-13T10:35:00Z',
        read: false,
      },
      {
        id: 'smsg-2',
        staffId: 'staff-clean-1',
        staffName: 'Maria Gonzalez',
        staffRole: 'cleaner',
        senderId: 'usr_cleaner_1',
        senderName: 'Maria Gonzalez',
        senderRole: 'cleaner',
        content:
          'Got it Alex! I already have fresh coastal linens packed in the van and will be on site right at 10:05 AM.',
        relatedRequestId: 'req-101',
        createdAt: '2026-12-13T10:42:00Z',
        read: true,
      },
      {
        id: 'smsg-3',
        staffId: 'staff-maint-2',
        staffName: 'Devon Brooks',
        staffRole: 'maintenance',
        senderId: 'usr_manager_1',
        senderName: 'Alex Vance',
        senderRole: 'manager',
        content:
          'Devon, Capt. Dave asked us to double-check the GFCI outlet by the Sunset Bay hot tub while you balance the chemicals.',
        relatedRequestId: 'req-102',
        createdAt: '2026-12-13T11:20:00Z',
        read: false,
      },
    ],
    notifications: [
      {
        id: 'notif-mgr-1',
        targetUserId: 'usr_manager_1',
        targetRole: 'manager',
        title: 'Action Required: Assign Checkout Cleaner',
        message:
          'Carousel Coastline High-Rise Suite (Res #OCRP-301928) has an unassigned checkout cleaning scheduled for 2026-12-18.',
        type: 'manager_action',
        relatedId: 'req-103',
        read: false,
        createdAt: '2026-12-13T12:00:00Z',
      },
      {
        id: 'notif-clean-1',
        targetUserId: 'usr_cleaner_1',
        targetRole: 'cleaner',
        title: 'New Turnover Assigned: The Grand Atlantic Penthouse',
        message:
          'Urgent full turnover scheduled for 2026-12-15 (10:00 AM). Door code 8392# is ready in My Tasks.',
        type: 'assignment',
        relatedId: 'req-101',
        read: false,
        createdAt: '2026-12-13T10:30:00Z',
      },
      {
        id: 'notif-maint-2',
        targetUserId: 'usr_maint_2',
        targetRole: 'maintenance',
        title: 'Work Order Assigned: Sunset Bay Marina Retreat',
        message:
          'Hot Tub Chemical Balance & Smart Lock Battery Check due 2026-12-16. Door code 4920#.',
        type: 'assignment',
        relatedId: 'req-102',
        read: false,
        createdAt: '2026-12-13T11:15:00Z',
      },
      {
        id: 'notif-open-clean-1',
        targetUserId: 'all_cleaners',
        targetRole: 'cleaner',
        title: 'Open Job Available to Claim: Dunes Edge Oceanfront Penthouse',
        message:
          'Mid-Stay Refresh & Oceanfront Glass Detail due 2026-12-19 ($145 flat refresh pay · Flexible 11 AM – 2 PM). Open the Job Board to claim.',
        type: 'open_job',
        relatedId: 'req-104',
        read: false,
        createdAt: '2026-12-13T13:10:00Z',
      },
      {
        id: 'notif-open-maint-1',
        targetUserId: 'all_maintenance',
        targetRole: 'maintenance',
        title: 'Open Job Available to Claim: Pine Isle Coastal Pine Villa',
        message:
          'Screened Porch Latch & Exterior Hose Bib Inspection due 2026-12-19. Open the Job Board to claim.',
        type: 'open_job',
        relatedId: 'req-105',
        read: false,
        createdAt: '2026-12-13T13:25:00Z',
      },
    ],
    dispatchLogs: [],
  };
}

function loadOpsState(): OpsState {
  try {
    if (fs.existsSync(OPS_STATE_FILE)) {
      const raw = fs.readFileSync(OPS_STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.serviceRequests)) {
        return {
          ...createInitialOpsState(),
          ...parsed,
        };
      }
    }
  } catch (err) {
    console.warn('Could not read operations state file, initializing defaults:', err);
  }
  return createInitialOpsState();
}

let opsState: OpsState = loadOpsState();

function persistOpsState() {
  try {
    fs.writeFileSync(OPS_STATE_FILE, JSON.stringify(opsState, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist operations state:', err);
  }
}

// Get full backend operational state
app.get('/api/operations/state', (_req: Request, res: Response) => {
  return res.json(opsState);
});

// Automated Booking Confirmation Workflow:
// 1. Dispatches distinct Guest Confirmation & Owner Booking Notification templates
// 2. Creates Checkout Cleaning Request on booking.checkOutDate
// 3. Queues "Assign Cleaner" action task to Property Manager (or auto-assigns if rule configured)
app.post('/api/bookings/confirm-workflow', (req: Request, res: Response) => {
  const { booking, property, guestTemplate, ownerTemplate, activeCleaners } = req.body || {};

  if (!booking || !booking.id || !booking.checkOutDate || !property || !property.id) {
    return res.status(400).json({ error: 'Valid booking and property payloads are required.' });
  }

  const now = new Date().toISOString();
  const ownerPayout = ((Number(booking.basePrice) || 0) * 0.85).toFixed(2);
  const templateVars: Record<string, string | number> = {
    booking_id: sanitizeText(booking.id, 64),
    guest_name: sanitizeText(booking.guestName, 120),
    guest_email: sanitizeText(booking.guestEmail, 160),
    guest_phone: sanitizeText(booking.guestPhone, 40),
    owner_name: sanitizeText(property.ownerName, 120),
    owner_email: sanitizeText(property.ownerEmail || 'owner@ocrentalpro.com', 160),
    property_name: sanitizeText(property.name, 160),
    property_address: sanitizeText(`${property.address || ''}, ${property.city || 'Ocean City'}, ${property.state || 'MD'}`, 240),
    check_in_date: sanitizeText(booking.checkInDate, 20),
    check_out_date: sanitizeText(booking.checkOutDate, 20),
    nights: Number(booking.nights) || 1,
    guests_count: Number(booking.guestsCount) || 2,
    base_price: (Number(booking.basePrice) || 0).toFixed(2),
    total_amount: (Number(booking.totalAmount) || 0).toFixed(2),
    owner_payout: ownerPayout,
    door_code: sanitizeText(booking.doorCode, 24),
    channel: sanitizeText(booking.channel || 'Direct (OC Rental Pro)', 64),
  };

  // 1. Guest Booking Confirmation (Guest template)
  const guestSubjectRaw = sanitizeText(
    guestTemplate?.subject || 'Your Ocean City Beach Vacation is Confirmed! (Res #{{booking_id}})',
    250
  );
  const guestBodyRaw = sanitizeText(
    guestTemplate?.bodyTemplate ||
      'Hi {{guest_name}}! Your stay at {{property_name}} ({{check_in_date}} to {{check_out_date}}) is confirmed. Door code: {{door_code}}.',
    2000
  );
  const guestDispatch = {
    id: `disp-gst-${Date.now()}`,
    bookingId: templateVars.booking_id,
    audience: 'guest',
    recipientName: templateVars.guest_name,
    recipientEmail: templateVars.guest_email,
    templateTitle: sanitizeText(guestTemplate?.title || 'Guest Instant Booking Confirmation', 140),
    subject: renderTemplateTokens(guestSubjectRaw, templateVars),
    bodyPreview: renderTemplateTokens(guestBodyRaw, templateVars),
    channel: sanitizeText(guestTemplate?.channel || 'SMS & Email', 40),
    sentAt: now,
  };

  // 2. Owner Booking Notification (Distinct Owner template)
  const ownerSubjectRaw = sanitizeText(
    ownerTemplate?.subject || 'New Confirmed Booking for {{property_name}} — {{check_in_date}} to {{check_out_date}}',
    250
  );
  const ownerBodyRaw = sanitizeText(
    ownerTemplate?.bodyTemplate ||
      'Hello {{owner_name}}, your unit {{property_name}} was booked by {{guest_name}} ({{check_in_date}} to {{check_out_date}}). Estimated net owner payout: ${{owner_payout}}. Checkout cleaning has been scheduled for {{check_out_date}}.',
    2000
  );
  const ownerDispatch = {
    id: `disp-own-${Date.now() + 1}`,
    bookingId: templateVars.booking_id,
    audience: 'owner',
    recipientName: templateVars.owner_name,
    recipientEmail: templateVars.owner_email,
    templateTitle: sanitizeText(ownerTemplate?.title || 'Owner New Booking Notification', 140),
    subject: renderTemplateTokens(ownerSubjectRaw, templateVars),
    bodyPreview: renderTemplateTokens(ownerBodyRaw, templateVars),
    channel: sanitizeText(ownerTemplate?.channel || 'Email', 40),
    sentAt: now,
  };

  opsState.dispatchLogs.unshift(ownerDispatch, guestDispatch);
  opsState.dispatchLogs = opsState.dispatchLogs.slice(0, 60);

  // 3. Evaluate checkout cleaning routing rule
  const checkoutRule = opsState.routingRules.find(
    (r) => r.requestType === 'cleaning' && r.triggerEvent === 'booking_checkout' && r.isEnabled
  );

  const cleaningRequestId = `req-chk-${Date.now().toString(36)}`;
  let assignedCleaner: { id: string; name: string; email: string; userId?: string } | null = null;

  if (checkoutRule?.mode === 'auto_assign_active' && Array.isArray(activeCleaners) && activeCleaners.length > 0) {
    const preferred = activeCleaners.find((c: any) => c.id === checkoutRule.preferredAssigneeId);
    const chosen = preferred || activeCleaners[0];
    if (chosen && chosen.id && chosen.name) {
      assignedCleaner = {
        id: sanitizeText(chosen.id, 64),
        name: sanitizeText(chosen.name, 120),
        email: sanitizeText(chosen.email, 160),
        userId: chosen.linkedUserId || STAFF_USER_MAP[chosen.id]?.userId,
      };
    }
  }

  const isOpenForClaimCheckout = checkoutRule?.mode === 'open_for_claim';

  const cleaningRequest = {
    id: cleaningRequestId,
    type: 'cleaning',
    propertyId: sanitizeText(property.id, 64),
    propertyName: sanitizeText(property.name, 160),
    propertyAddress: templateVars.property_address,
    doorCode: templateVars.door_code,
    title: `Checkout Cleaning Turnover — Res #${templateVars.booking_id}`,
    description: `Auto-scheduled on guest check-out date (${templateVars.check_out_date}) for ${templateVars.guest_name} (${templateVars.guests_count} guests). Complete turnover sanitization and linen reset before 4:00 PM arrival.`,
    priority: 'Normal',
    dueDate: templateVars.check_out_date,
    assigneeId: assignedCleaner ? assignedCleaner.id : '',
    assigneeName: assignedCleaner
      ? assignedCleaner.name
      : isOpenForClaimCheckout
      ? 'Open for Claim (Job Board)'
      : 'Unassigned (Awaiting Manager)',
    assigneeEmail: assignedCleaner ? assignedCleaner.email : '',
    assignmentStatus: assignedCleaner
      ? 'assigned'
      : isOpenForClaimCheckout
      ? 'open_for_claim'
      : 'unassigned',
    workStatus: assignedCleaner
      ? 'assigned'
      : isOpenForClaimCheckout
      ? 'open_for_claim'
      : 'pending_assignment',
    status: 'open',
    bookingId: templateVars.booking_id,
    source: 'auto_checkout',
    routedByRule: checkoutRule?.name || 'Booking Checkout → Unassigned Turnover + Manager Assign Task',
    ...(isOpenForClaimCheckout
      ? {
          listedForClaimAt: now,
          claimNotes: 'Auto-listed checkout turnover — first active cleaner to claim receives smart lock access.',
        }
      : {}),
    createdAt: now,
  };

  opsState.serviceRequests.unshift(cleaningRequest);

  let managerTask: any = null;
  const createdNotifications: any[] = [];

  // Owner in-app notification
  const ownerNotif = {
    id: `notif-own-${Date.now()}`,
    targetUserId: sanitizeText(property.ownerId || 'usr_owner_1', 64),
    targetRole: 'owner',
    title: `New Booking Confirmed: ${templateVars.property_name}`,
    message: `${templateVars.guest_name} booked ${templateVars.check_in_date} → ${templateVars.check_out_date} (Est. owner payout $${ownerPayout}).`,
    type: 'booking',
    relatedId: templateVars.booking_id,
    read: false,
    createdAt: now,
  };
  createdNotifications.push(ownerNotif);

  if (assignedCleaner) {
    // Auto-assigned to active cleaner
    const cleanerNotif = {
      id: `notif-cln-${Date.now() + 2}`,
      targetUserId: assignedCleaner.userId || 'usr_cleaner_1',
      targetRole: 'cleaner',
      title: `Auto-Routed Cleaning: ${templateVars.property_name}`,
      message: `Checkout turnover scheduled for ${templateVars.check_out_date} (Res #${templateVars.booking_id}). Door code ${templateVars.door_code}.`,
      type: 'assignment',
      relatedId: cleaningRequestId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(cleanerNotif);

    opsState.staffMessages.push({
      id: `smsg-${Date.now()}`,
      staffId: assignedCleaner.id,
      staffName: assignedCleaner.name,
      staffRole: 'cleaner',
      senderId: 'usr_manager_1',
      senderName: 'OC Rental Pro Auto-Dispatch',
      senderRole: 'manager',
      content: `Automated Turnover Dispatch: ${templateVars.property_name} on ${templateVars.check_out_date} (10:00 AM checkout). Door code: ${templateVars.door_code}.`,
      relatedRequestId: cleaningRequestId,
      createdAt: now,
      read: false,
    });
  } else if (isOpenForClaimCheckout) {
    // Broadcast open turnover to Active Cleaners job board
    const openJobNotif = {
      id: `notif-open-chk-${Date.now() + 2}`,
      targetUserId: 'all_cleaners',
      targetRole: 'cleaner',
      title: `Open Checkout Turnover to Claim: ${templateVars.property_name}`,
      message: `New checkout turnover on ${templateVars.check_out_date} (Res #${templateVars.booking_id}) is open on the Job Board. First active cleaner to claim takes the shift.`,
      type: 'open_job',
      relatedId: cleaningRequestId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(openJobNotif);
  } else {
    // Create Manager Action Task to assign from Active Cleaners group (or list for claim)
    managerTask = {
      id: `mtask-${Date.now().toString(36)}`,
      type: 'assign_cleaner',
      serviceRequestId: cleaningRequestId,
      bookingId: templateVars.booking_id,
      propertyId: sanitizeText(property.id, 64),
      propertyName: templateVars.property_name,
      dueDate: templateVars.check_out_date,
      title: `Assign or List Cleaner Turnover (${templateVars.property_name})`,
      description: `Booking #${templateVars.booking_id} checks out on ${templateVars.check_out_date} at 10:00 AM. Assign an active cleaner directly or list it on the Open Job Board to claim.`,
      status: 'pending',
      createdAt: now,
    };
    opsState.managerTasks.unshift(managerTask);

    const managerNotif = {
      id: `notif-mgr-${Date.now() + 3}`,
      targetUserId: 'usr_manager_1',
      targetRole: 'manager',
      title: `Action Required: Assign or List Checkout Cleaner`,
      message: `${templateVars.property_name} (Res #${templateVars.booking_id}) needs a cleaner assigned or listed for claim on ${templateVars.check_out_date}.`,
      type: 'manager_action',
      relatedId: cleaningRequestId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(managerNotif);
  }

  opsState.notifications.unshift(...createdNotifications);
  persistOpsState();

  return res.json({
    success: true,
    cleaningRequest,
    managerTask,
    notifications: createdNotifications,
    dispatchEntries: [guestDispatch, ownerDispatch],
  });
});

// Create & Automatically Route Cleaning or Maintenance Request (supports Direct Assign, Manager Queue, or Open for Claim)
app.post('/api/service-requests', (req: Request, res: Response) => {
  const {
    type,
    propertyId,
    propertyName,
    propertyAddress,
    doorCode,
    title,
    description,
    priority,
    dueDate,
    assigneeId,
    assigneeName,
    assigneeEmail,
    activeCandidates,
    dispatchMode,
    claimNotes,
  } = req.body || {};

  if ((type !== 'cleaning' && type !== 'maintenance') || !propertyId || !title) {
    return res.status(400).json({ error: 'Valid type (cleaning | maintenance), propertyId, and title are required.' });
  }

  const now = new Date().toISOString();
  const reqId = `req-${Date.now().toString(36)}`;
  const cleanPriority = priority === 'Urgent' || priority === 'Low' ? priority : 'Normal';
  const normalizedDispatchMode =
    dispatchMode === 'open_for_claim' || dispatchMode === 'direct_assign' ? dispatchMode : 'auto';
  const cleanClaimNotes = sanitizeText(claimNotes, 300);
  const triggerEvent = cleanPriority === 'Urgent' ? 'urgent_issue' : 'manual_request';

  // Find matching routing rule
  const matchingRule =
    opsState.routingRules.find(
      (r) => r.requestType === type && r.triggerEvent === triggerEvent && r.isEnabled
    ) ||
    opsState.routingRules.find(
      (r) => r.requestType === type && r.isEnabled
    );

  let resolvedAssigneeId = sanitizeText(assigneeId, 64);
  let resolvedAssigneeName = sanitizeText(assigneeName, 120);
  let resolvedAssigneeEmail = sanitizeText(assigneeEmail, 160);
  let resolvedUserId = STAFF_USER_MAP[resolvedAssigneeId]?.userId;

  const shouldListForClaim =
    normalizedDispatchMode === 'open_for_claim' ||
    (!resolvedAssigneeId && normalizedDispatchMode === 'auto' && matchingRule?.mode === 'open_for_claim');

  // If no explicit assignee selected and not listing for claim, evaluate automated routing rule
  if (
    !shouldListForClaim &&
    !resolvedAssigneeId &&
    matchingRule?.mode === 'auto_assign_active' &&
    Array.isArray(activeCandidates) &&
    activeCandidates.length > 0
  ) {
    const preferred = activeCandidates.find((c: any) => c.id === matchingRule.preferredAssigneeId);
    const chosen = preferred || activeCandidates[0];
    if (chosen) {
      resolvedAssigneeId = sanitizeText(chosen.id, 64);
      resolvedAssigneeName = sanitizeText(chosen.name, 120);
      resolvedAssigneeEmail = sanitizeText(chosen.email, 160);
      resolvedUserId = chosen.linkedUserId || STAFF_USER_MAP[resolvedAssigneeId]?.userId;
    }
  }

  const isAssigned = !shouldListForClaim && Boolean(resolvedAssigneeId && resolvedAssigneeName);

  const newRequest = {
    id: reqId,
    type,
    propertyId: sanitizeText(propertyId, 64),
    propertyName: sanitizeText(propertyName, 160),
    propertyAddress: sanitizeText(propertyAddress, 240),
    doorCode: sanitizeText(doorCode || '4481#', 24),
    title: sanitizeText(title, 180),
    description: sanitizeText(description, 1500),
    priority: cleanPriority,
    dueDate: sanitizeText(dueDate || now.slice(0, 10), 20),
    assigneeId: isAssigned ? resolvedAssigneeId : '',
    assigneeName: isAssigned
      ? resolvedAssigneeName
      : shouldListForClaim
      ? 'Open for Claim (Job Board)'
      : 'Unassigned (Awaiting Manager)',
    assigneeEmail: isAssigned ? resolvedAssigneeEmail : '',
    assignmentStatus: isAssigned
      ? 'assigned'
      : shouldListForClaim
      ? 'open_for_claim'
      : 'unassigned',
    workStatus: isAssigned
      ? 'assigned'
      : shouldListForClaim
      ? 'open_for_claim'
      : 'pending_assignment',
    status: 'open',
    source: 'manual',
    routedByRule: shouldListForClaim
      ? normalizedDispatchMode === 'open_for_claim'
        ? 'Manager Listed on Open Job Board'
        : matchingRule?.name || 'Auto-Listed on Open Job Board'
      : matchingRule?.name || 'Manual Dispatch',
    ...(shouldListForClaim
      ? {
          listedForClaimAt: now,
          claimNotes: cleanClaimNotes || undefined,
        }
      : {}),
    createdAt: now,
  };

  opsState.serviceRequests.unshift(newRequest);

  let managerTask: any = null;
  const createdNotifications: any[] = [];
  let dispatchEntry: any = null;

  if (isAssigned) {
    const staffRole = type === 'cleaning' ? 'cleaner' : 'maintenance';
    const notif = {
      id: `notif-stf-${Date.now()}`,
      targetUserId: resolvedUserId || (staffRole === 'cleaner' ? 'usr_cleaner_1' : 'usr_maint_1'),
      targetRole: staffRole,
      title: `${cleanPriority === 'Urgent' ? 'URGENT ' : ''}${type === 'cleaning' ? 'Cleaning' : 'Maintenance'} Assigned: ${newRequest.propertyName}`,
      message: `${newRequest.title} — Due ${newRequest.dueDate}. Door code: ${newRequest.doorCode}.`,
      type: 'assignment',
      relatedId: reqId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(notif);

    opsState.staffMessages.push({
      id: `smsg-${Date.now()}`,
      staffId: resolvedAssigneeId,
      staffName: resolvedAssigneeName,
      staffRole,
      senderId: 'usr_manager_1',
      senderName: 'Alex Vance (Dispatch)',
      senderRole: 'manager',
      content: `New ${type} assignment at ${newRequest.propertyName} (Due ${newRequest.dueDate}, Priority: ${cleanPriority}): ${newRequest.title}. ${newRequest.description}`,
      relatedRequestId: reqId,
      createdAt: now,
      read: false,
    });
  } else if (shouldListForClaim) {
    const staffRole: 'cleaner' | 'maintenance' = type === 'cleaning' ? 'cleaner' : 'maintenance';
    const openNotif = {
      id: `notif-open-${Date.now()}`,
      targetUserId: staffRole === 'cleaner' ? 'all_cleaners' : 'all_maintenance',
      targetRole: staffRole,
      title: `Open ${type === 'cleaning' ? 'Cleaning' : 'Maintenance'} Job to Claim: ${newRequest.propertyName}`,
      message: `${newRequest.title} (Due ${newRequest.dueDate}${cleanClaimNotes ? ` · ${cleanClaimNotes}` : ''}). Open your Job Board to claim.`,
      type: 'open_job',
      relatedId: reqId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(openNotif);

    dispatchEntry = {
      id: `disp-open-${Date.now()}`,
      audience: staffRole,
      recipientName: staffRole === 'cleaner' ? 'Active Cleaners Group' : 'Active Maintenance Techs Group',
      recipientEmail: staffRole === 'cleaner' ? 'cleaners@ocrentalpro.com' : 'maintenance@ocrentalpro.com',
      templateTitle: 'Open Job Board Broadcast',
      subject: `Open Job Available to Claim: ${newRequest.propertyName} (${newRequest.dueDate})`,
      bodyPreview: `${newRequest.title} listed on the Open Job Board.${cleanClaimNotes ? ` Notes: ${cleanClaimNotes}` : ''}`,
      channel: 'In-App & Email',
      sentAt: now,
    };
    opsState.dispatchLogs.unshift(dispatchEntry);
  } else {
    managerTask = {
      id: `mtask-${Date.now().toString(36)}`,
      type: type === 'cleaning' ? 'assign_cleaner' : 'assign_maintenance',
      serviceRequestId: reqId,
      propertyId: newRequest.propertyId,
      propertyName: newRequest.propertyName,
      dueDate: newRequest.dueDate,
      title: `Assign or List ${type === 'cleaning' ? 'Cleaner' : 'Maintenance Tech'}: ${newRequest.title}`,
      description: `${newRequest.propertyName} (${cleanPriority} priority, due ${newRequest.dueDate}). Directly assign an active specialist or list it on the Open Job Board to be claimed.`,
      status: 'pending',
      createdAt: now,
    };
    opsState.managerTasks.unshift(managerTask);

    const mgrNotif = {
      id: `notif-mgr-${Date.now()}`,
      targetUserId: 'usr_manager_1',
      targetRole: 'manager',
      title: `Dispatch Needed: ${newRequest.propertyName}`,
      message: `Unassigned ${type} request "${newRequest.title}" (Due ${newRequest.dueDate}) is ready to assign or list to claim.`,
      type: 'manager_action',
      relatedId: reqId,
      read: false,
      createdAt: now,
    };
    createdNotifications.push(mgrNotif);
  }

  opsState.notifications.unshift(...createdNotifications);
  persistOpsState();

  return res.json({
    success: true,
    serviceRequest: newRequest,
    managerTask,
    notifications: createdNotifications,
    dispatchEntry,
  });
});

// Manager Lists an Unassigned (or Released) Job on the Open Claim Board for Cleaners / Maintenance Techs
app.post('/api/service-requests/:id/list-open', (req: Request, res: Response) => {
  const { id } = req.params;
  const { claimNotes } = req.body || {};

  const target = opsState.serviceRequests.find((r) => r.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Service request not found.' });
  }
  if (target.status === 'completed' || target.workStatus === 'completed' || target.workStatus === 'in_progress') {
    return res.status(409).json({ error: 'Jobs that are already in progress or completed cannot be listed for claim.' });
  }

  const now = new Date().toISOString();
  const cleanNotes = sanitizeText(claimNotes, 300);

  target.assigneeId = '';
  target.assigneeName = 'Open for Claim (Job Board)';
  target.assigneeEmail = '';
  target.assignmentStatus = 'open_for_claim';
  target.workStatus = 'open_for_claim';
  target.listedForClaimAt = now;
  target.claimNotes = cleanNotes || target.claimNotes || undefined;

  for (const task of opsState.managerTasks) {
    if (task.serviceRequestId === id && task.status === 'pending') {
      task.status = 'resolved';
      task.assignedToName = 'Listed for Claim';
    }
  }

  const staffRole: 'cleaner' | 'maintenance' = target.type === 'cleaning' ? 'cleaner' : 'maintenance';
  const openNotif = {
    id: `notif-open-${Date.now()}`,
    targetUserId: staffRole === 'cleaner' ? 'all_cleaners' : 'all_maintenance',
    targetRole: staffRole,
    title: `Open ${target.type === 'cleaning' ? 'Cleaning' : 'Maintenance'} Job to Claim: ${target.propertyName}`,
    message: `${target.title} (Due ${target.dueDate}${cleanNotes ? ` · ${cleanNotes}` : ''}). Open your Job Board to claim.`,
    type: 'open_job',
    relatedId: target.id,
    read: false,
    createdAt: now,
  };
  opsState.notifications.unshift(openNotif);

  const dispatchEntry = {
    id: `disp-open-${Date.now()}`,
    bookingId: target.bookingId,
    audience: staffRole,
    recipientName: staffRole === 'cleaner' ? 'Active Cleaners Group' : 'Active Maintenance Techs Group',
    recipientEmail: staffRole === 'cleaner' ? 'cleaners@ocrentalpro.com' : 'maintenance@ocrentalpro.com',
    templateTitle: 'Open Job Board Broadcast',
    subject: `Open Job Available to Claim: ${target.propertyName} (${target.dueDate})`,
    bodyPreview: `${target.title} is now open for active ${staffRole === 'cleaner' ? 'cleaners' : 'maintenance technicians'} to claim.${cleanNotes ? ` Notes: ${cleanNotes}` : ''}`,
    channel: 'In-App & Email',
    sentAt: now,
  };
  opsState.dispatchLogs.unshift(dispatchEntry);
  persistOpsState();

  return res.json({
    success: true,
    serviceRequest: target,
    managerTasks: opsState.managerTasks,
    notification: openNotif,
    dispatchEntry,
  });
});

// Active Cleaner or Maintenance Tech Claims an Open Job from the Job Board
app.post('/api/service-requests/:id/claim', (req: Request, res: Response) => {
  const { id } = req.params;
  const { claimerId, claimerUserId, claimerName, claimerEmail, claimerRole } = req.body || {};

  if (!claimerId || !claimerName || (claimerRole !== 'cleaner' && claimerRole !== 'maintenance')) {
    return res.status(400).json({ error: 'Valid claimerId, claimerName, and claimerRole (cleaner | maintenance) are required.' });
  }

  const target = opsState.serviceRequests.find((r) => r.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Service request not found.' });
  }

  // Enforce role-to-job-type eligibility
  const expectedRole = target.type === 'cleaning' ? 'cleaner' : 'maintenance';
  if (claimerRole !== expectedRole) {
    return res.status(403).json({
      error: `Only active ${expectedRole === 'cleaner' ? 'cleaners' : 'maintenance technicians'} can claim ${target.type} jobs.`,
    });
  }

  // Atomic check: prevent double-claiming or claiming an already assigned/completed job
  if (target.assignmentStatus !== 'open_for_claim' || target.status === 'completed') {
    return res.status(409).json({
      error: 'This job has already been claimed or assigned to another team member.',
    });
  }

  const now = new Date().toISOString();
  const cleanId = sanitizeText(claimerId, 64);
  const cleanName = sanitizeText(claimerName, 120);
  const cleanEmail = sanitizeText(claimerEmail, 160);
  const resolvedUserId =
    sanitizeText(claimerUserId, 64) ||
    STAFF_USER_MAP[cleanId]?.userId ||
    (claimerRole === 'cleaner' ? 'usr_cleaner_1' : 'usr_maint_1');

  target.assigneeId = cleanId;
  target.assigneeName = cleanName;
  target.assigneeEmail = cleanEmail;
  target.assignmentStatus = 'assigned';
  target.workStatus = 'assigned';
  target.claimedAt = now;
  target.claimedByRole = claimerRole;

  for (const task of opsState.managerTasks) {
    if (task.serviceRequestId === id) {
      task.status = 'resolved';
      task.assignedToName = `${cleanName} (Claimed)`;
    }
  }

  const staffMsg = {
    id: `smsg-clm-${Date.now()}`,
    staffId: cleanId,
    staffName: cleanName,
    staffRole: claimerRole,
    senderId: 'usr_manager_1',
    senderName: 'OC Rental Pro Dispatch',
    senderRole: 'manager',
    content: `Job Claim Confirmed! You claimed "${target.title}" at ${target.propertyName} (Due ${target.dueDate}). Smart lock entry code is now unlocked: ${target.doorCode || '4481#'}. Address: ${target.propertyAddress || 'Ocean City, MD'}.`,
    relatedRequestId: target.id,
    createdAt: now,
    read: false,
  };
  opsState.staffMessages.push(staffMsg);

  const managerNotif = {
    id: `notif-mgr-clm-${Date.now()}`,
    targetUserId: 'usr_manager_1',
    targetRole: 'manager',
    title: `Open Job Claimed: ${target.propertyName}`,
    message: `${cleanName} claimed "${target.title}" (Due ${target.dueDate}) from the Open Job Board.`,
    type: 'job_claimed',
    relatedId: target.id,
    read: false,
    createdAt: now,
  };

  const claimerNotif = {
    id: `notif-stf-clm-${Date.now() + 1}`,
    targetUserId: resolvedUserId,
    targetRole: claimerRole,
    title: `Claim Confirmed: ${target.propertyName} (${target.dueDate})`,
    message: `"${target.title}" has been added to My Tasks & My Calendar. Smart lock code: ${target.doorCode || '4481#'}.`,
    type: 'assignment',
    relatedId: target.id,
    read: false,
    createdAt: now,
  };

  opsState.notifications.unshift(claimerNotif, managerNotif);

  const dispatchEntry = {
    id: `disp-clm-${Date.now()}`,
    bookingId: target.bookingId,
    audience: claimerRole,
    recipientName: cleanName,
    recipientEmail: cleanEmail,
    templateTitle: 'Open Job Claim Confirmation',
    subject: `Job Claimed: ${target.propertyName} (${target.dueDate})`,
    bodyPreview: `${cleanName} claimed "${target.title}" from the Open Job Board. Door code unlocked and calendar updated.`,
    channel: 'In-App & Email',
    sentAt: now,
  };
  opsState.dispatchLogs.unshift(dispatchEntry);
  persistOpsState();

  return res.json({
    success: true,
    serviceRequest: target,
    managerTasks: opsState.managerTasks,
    staffMessage: staffMsg,
    notifications: [claimerNotif, managerNotif],
    dispatchEntry,
  });
});

// Manager Assigns an Active Cleaner or Maintenance Tech to a Service Request
app.post('/api/service-requests/:id/assign', (req: Request, res: Response) => {
  const { id } = req.params;
  const { assigneeId, assigneeName, assigneeEmail, linkedUserId, customTemplate } = req.body || {};

  if (!assigneeId || !assigneeName) {
    return res.status(400).json({ error: 'assigneeId and assigneeName are required.' });
  }

  const target = opsState.serviceRequests.find((r) => r.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Service request not found.' });
  }

  const now = new Date().toISOString();
  target.assigneeId = sanitizeText(assigneeId, 64);
  target.assigneeName = sanitizeText(assigneeName, 120);
  target.assigneeEmail = sanitizeText(assigneeEmail, 160);
  target.assignmentStatus = 'assigned';
  target.workStatus = target.status === 'completed' ? 'completed' : 'assigned';

  // Resolve any matching manager action task
  for (const task of opsState.managerTasks) {
    if (task.serviceRequestId === id && task.status === 'pending') {
      task.status = 'resolved';
      task.assignedToName = target.assigneeName;
    }
  }

  const staffRole: 'cleaner' | 'maintenance' = target.type === 'cleaning' ? 'cleaner' : 'maintenance';
  const targetUserId =
    sanitizeText(linkedUserId, 64) ||
    STAFF_USER_MAP[target.assigneeId]?.userId ||
    (staffRole === 'cleaner' ? 'usr_cleaner_1' : 'usr_maint_1');

  const vars = {
    assignee_name: target.assigneeName,
    property_name: target.propertyName,
    property_address: target.propertyAddress || 'Ocean City, MD',
    due_date: target.dueDate,
    priority: target.priority,
    door_code: target.doorCode || '4481#',
    task_title: target.title,
    task_description: target.description,
  };

  const renderedMessage = customTemplate?.bodyTemplate
    ? renderTemplateTokens(sanitizeText(customTemplate.bodyTemplate, 2000), vars)
    : `Assigned ${target.type} job at ${target.propertyName} for ${target.dueDate}. Priority: ${target.priority}. Door Code: ${vars.door_code}. ${target.description}`;

  const renderedSubject = customTemplate?.subject
    ? renderTemplateTokens(sanitizeText(customTemplate.subject, 250), vars)
    : `New ${target.type === 'cleaning' ? 'Cleaning' : 'Maintenance'} Assignment: ${target.propertyName} (${target.dueDate})`;

  const staffMsg = {
    id: `smsg-${Date.now()}`,
    staffId: target.assigneeId,
    staffName: target.assigneeName,
    staffRole,
    senderId: 'usr_manager_1',
    senderName: 'Alex Vance',
    senderRole: 'manager',
    content: renderedMessage,
    relatedRequestId: target.id,
    createdAt: now,
    read: false,
  };
  opsState.staffMessages.push(staffMsg);

  const staffNotif = {
    id: `notif-asgn-${Date.now()}`,
    targetUserId,
    targetRole: staffRole,
    title: `Assigned: ${target.propertyName} (${target.dueDate})`,
    message: `${target.title} · Door code ${vars.door_code}. Open My Tasks to begin.`,
    type: 'assignment',
    relatedId: target.id,
    read: false,
    createdAt: now,
  };
  opsState.notifications.unshift(staffNotif);

  const dispatchEntry = {
    id: `disp-stf-${Date.now()}`,
    bookingId: target.bookingId,
    audience: staffRole,
    recipientName: target.assigneeName,
    recipientEmail: target.assigneeEmail,
    templateTitle: sanitizeText(customTemplate?.title || 'Staff Assignment Dispatch', 140),
    subject: renderedSubject,
    bodyPreview: renderedMessage,
    channel: 'In-App & Email',
    sentAt: now,
  };
  opsState.dispatchLogs.unshift(dispatchEntry);
  persistOpsState();

  return res.json({
    success: true,
    serviceRequest: target,
    managerTasks: opsState.managerTasks,
    staffMessage: staffMsg,
    notification: staffNotif,
    dispatchEntry,
  });
});

// Update Service Request Work Status (Cleaner / Maintenance Tech / Manager)
app.patch('/api/service-requests/:id/status', (req: Request, res: Response) => {
  const { id } = req.params;
  const { workStatus, actorName, actorRole } = req.body || {};

  const allowedStatuses = ['pending_assignment', 'open_for_claim', 'assigned', 'in_progress', 'completed'];
  if (!allowedStatuses.includes(workStatus)) {
    return res.status(400).json({ error: 'Invalid workStatus value.' });
  }

  const target = opsState.serviceRequests.find((r) => r.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Service request not found.' });
  }

  target.workStatus = workStatus;
  target.status = workStatus === 'completed' ? 'completed' : 'open';

  const now = new Date().toISOString();
  let managerNotification: any = null;

  if (actorRole === 'cleaner' || actorRole === 'maintenance') {
    managerNotification = {
      id: `notif-stat-${Date.now()}`,
      targetUserId: 'usr_manager_1',
      targetRole: 'manager',
      title:
        workStatus === 'completed'
          ? `Task Completed: ${target.propertyName}`
          : `Job Started: ${target.propertyName}`,
      message: `${sanitizeText(actorName || target.assigneeName, 120)} marked "${target.title}" as ${workStatus.replace('_', ' ')}.`,
      type: 'status_update',
      relatedId: target.id,
      read: false,
      createdAt: now,
    };
    opsState.notifications.unshift(managerNotification);
  }

  persistOpsState();
  return res.json({
    success: true,
    serviceRequest: target,
    notification: managerNotification,
  });
});

// Update Routing Rules
app.put('/api/routing-rules', (req: Request, res: Response) => {
  const { rules } = req.body || {};
  if (!Array.isArray(rules)) {
    return res.status(400).json({ error: 'rules array is required.' });
  }
  opsState.routingRules = rules.slice(0, 25).map((r: any) => ({
    id: sanitizeText(r.id || `rule-${Date.now()}`, 64),
    name: sanitizeText(r.name, 160),
    requestType: r.requestType === 'maintenance' ? 'maintenance' : 'cleaning',
    triggerEvent: ['booking_checkout', 'manual_request', 'urgent_issue'].includes(r.triggerEvent)
      ? r.triggerEvent
      : 'manual_request',
    propertyScope: sanitizeText(r.propertyScope || 'All', 80),
    mode: ['manager_queue', 'auto_assign_active', 'open_for_claim'].includes(r.mode)
      ? r.mode
      : 'manager_queue',
    targetGroupId: sanitizeText(r.targetGroupId || 'grp-cleaners', 64),
    preferredAssigneeId: sanitizeText(r.preferredAssigneeId || '', 64),
    notifyTemplateId: sanitizeText(r.notifyTemplateId || '', 64),
    isEnabled: Boolean(r.isEnabled),
  }));
  persistOpsState();
  return res.json({ success: true, routingRules: opsState.routingRules });
});

// Two-Way Staff Messaging Endpoint
app.post('/api/staff/messages', (req: Request, res: Response) => {
  const { staffId, staffName, staffRole, senderId, senderName, senderRole, content, relatedRequestId } = req.body || {};
  const cleanContent = sanitizeText(content, 1500);

  if (!staffId || !cleanContent) {
    return res.status(400).json({ error: 'staffId and message content are required.' });
  }

  const now = new Date().toISOString();
  const normalizedStaffRole: 'cleaner' | 'maintenance' = staffRole === 'maintenance' ? 'maintenance' : 'cleaner';
  const msg = {
    id: `smsg-${Date.now().toString(36)}`,
    staffId: sanitizeText(staffId, 64),
    staffName: sanitizeText(staffName || STAFF_USER_MAP[staffId]?.name || 'Field Staff', 120),
    staffRole: normalizedStaffRole,
    senderId: sanitizeText(senderId || 'usr_manager_1', 64),
    senderName: sanitizeText(senderName || 'Alex Vance', 120),
    senderRole: sanitizeText(senderRole || 'manager', 24),
    content: cleanContent,
    relatedRequestId: relatedRequestId ? sanitizeText(relatedRequestId, 64) : undefined,
    createdAt: now,
    read: false,
  };

  opsState.staffMessages.push(msg);

  // Create notification for the other party
  const isFromManager = msg.senderRole === 'manager';
  const recipientUserId = isFromManager
    ? STAFF_USER_MAP[msg.staffId]?.userId || (normalizedStaffRole === 'cleaner' ? 'usr_cleaner_1' : 'usr_maint_1')
    : 'usr_manager_1';
  const recipientRole = isFromManager ? normalizedStaffRole : 'manager';

  const notif = {
    id: `notif-msg-${Date.now()}`,
    targetUserId: recipientUserId,
    targetRole: recipientRole,
    title: `New Message from ${msg.senderName}`,
    message: cleanContent.slice(0, 140),
    type: 'message',
    relatedId: msg.id,
    read: false,
    createdAt: now,
  };
  opsState.notifications.unshift(notif);
  persistOpsState();

  return res.json({ success: true, message: msg, notification: notif });
});

// Notification Read Endpoints
app.patch('/api/notifications/:id/read', (req: Request, res: Response) => {
  const target = opsState.notifications.find((n) => n.id === req.params.id);
  if (target) {
    target.read = true;
    persistOpsState();
  }
  return res.json({ success: true });
});

app.post('/api/notifications/mark-all-read', (req: Request, res: Response) => {
  const { targetUserId, targetRole } = req.body || {};
  for (const n of opsState.notifications) {
    if (
      (targetUserId && n.targetUserId === targetUserId) ||
      (targetRole && n.targetRole === targetRole)
    ) {
      n.read = true;
    }
  }
  persistOpsState();
  return res.json({ success: true });
});

// In development, mount Vite dev server as middleware
async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files from dist in production
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`OC Rental Pro server running on http://0.0.0.0:${port}`);
  });
}

startServer();
