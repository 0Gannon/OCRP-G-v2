import { Booking, Property, ServiceRequest } from '../types';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Google Workspace session expired. Please sign in with Google again.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function workspaceFetch(url: string, token: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    let errDetail = `${res.status} ${res.statusText}`;
    try {
      const errJson = await res.json();
      errDetail = errJson?.error?.message || errDetail;
    } catch {
      // ignore parse errors
    }
    throw new Error(`Google Workspace API error: ${errDetail}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// ============================================================
// 1. GOOGLE DRIVE — "/Rental Units/<unit name>" Folder Hierarchy
// ============================================================

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  iconLink?: string;
}

export async function ensureRentalUnitsRootFolder(token: string): Promise<DriveFileItem> {
  const q = encodeURIComponent(
    `name = 'Rental Units' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const search = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink)&pageSize=5`,
    token
  );

  if (search?.files && search.files.length > 0) {
    return search.files[0];
  }

  return workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rental Units',
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
}

export async function ensureUnitDriveFolder(
  token: string,
  unitName: string
): Promise<{ rootFolder: DriveFileItem; unitFolder: DriveFileItem }> {
  const rootFolder = await ensureRentalUnitsRootFolder(token);
  const safeName = escapeDriveQuery(unitName);
  const q = encodeURIComponent(
    `name = '${safeName}' and '${rootFolder.id}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const search = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink)&pageSize=5`,
    token
  );

  if (search?.files && search.files.length > 0) {
    return { rootFolder, unitFolder: search.files[0] };
  }

  const unitFolder = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        name: unitName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [rootFolder.id],
      }),
    }
  );

  return { rootFolder, unitFolder };
}

export async function listDriveFolderContents(
  token: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const data = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,iconLink)&orderBy=modifiedTime desc&pageSize=30`,
    token
  );
  return data?.files || [];
}

export async function moveFileToDriveFolder(
  token: string,
  fileId: string,
  targetFolderId: string
): Promise<void> {
  const meta = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents`,
    token
  );
  const prevParents = (meta?.parents || []).join(',');
  const removeQuery = prevParents ? `&removeParents=${encodeURIComponent(prevParents)}` : '';
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?addParents=${encodeURIComponent(targetFolderId)}${removeQuery}&fields=id,parents`,
    token,
    { method: 'PATCH', body: JSON.stringify({}) }
  );
}

export async function shareDriveFileWithEmail(
  token: string,
  fileId: string,
  emailAddress: string,
  role: 'reader' | 'commenter' | 'writer' = 'reader'
): Promise<void> {
  if (!emailAddress || !emailAddress.includes('@')) return;
  try {
    await workspaceFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions?sendNotificationEmail=false`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          type: 'user',
          role,
          emailAddress,
        }),
      }
    );
  } catch (err) {
    // Non-fatal if sharing outside domain or invalid email
    console.warn(`Could not share Drive file with ${emailAddress}:`, err);
  }
}

// ============================================================
// 2. GOOGLE SHEETS — Export Check-Ins, Check-Outs, Guests & Metrics
// ============================================================

export type SheetExportType =
  | 'Full Operations Workbook'
  | 'Check-Ins & Check-Outs'
  | 'Guest Directory'
  | 'Property Metrics';

export async function exportOperationsToGoogleSheet(
  token: string,
  properties: Property[],
  bookings: Booking[],
  reportType: SheetExportType
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string; rowCount: number }> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const title = `OC Rental Pro - ${reportType} (${dateStamp})`;

  const sheetsConfig: { properties: { title: string } }[] = [];
  if (reportType === 'Full Operations Workbook' || reportType === 'Check-Ins & Check-Outs') {
    sheetsConfig.push({ properties: { title: 'Check-Ins & Check-Outs' } });
  }
  if (reportType === 'Full Operations Workbook' || reportType === 'Guest Directory') {
    sheetsConfig.push({ properties: { title: 'Guest Information' } });
  }
  if (reportType === 'Full Operations Workbook' || reportType === 'Property Metrics') {
    sheetsConfig.push({ properties: { title: 'Property Metrics' } });
  }

  const created = await workspaceFetch('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: sheetsConfig,
    }),
  });

  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string = created.spreadsheetUrl;

  const valueData: { range: string; values: (string | number)[][] }[] = [];
  let rowCount = 0;

  if (reportType === 'Full Operations Workbook' || reportType === 'Check-Ins & Check-Outs') {
    const checkRows: (string | number)[][] = [
      [
        'Booking ID',
        'Rental Unit',
        'Neighborhood',
        'Guest Name',
        'Check-In Date',
        'Check-Out Date',
        'Nights',
        'Guests',
        'Status',
        'Door Code',
        'Channel',
        'Total ($)',
      ],
      ...bookings.map((b) => [
        b.id,
        b.propertyName,
        b.propertyNeighborhood,
        b.guestName,
        b.checkInDate,
        b.checkOutDate,
        b.nights,
        b.guestsCount,
        b.status,
        b.doorCode,
        b.channel,
        b.totalAmount,
      ]),
    ];
    rowCount += bookings.length;
    valueData.push({
      range: `'Check-Ins & Check-Outs'!A1`,
      values: checkRows,
    });
  }

  if (reportType === 'Full Operations Workbook' || reportType === 'Guest Directory') {
    const guestRows: (string | number)[][] = [
      [
        'Booking ID',
        'Guest Name',
        'Email',
        'Phone',
        'Party Size',
        'Rental Unit',
        'Check-In',
        'Check-Out',
        'Payment Method',
        'Transaction ID',
        'Total Paid ($)',
      ],
      ...bookings.map((b) => [
        b.id,
        b.guestName,
        b.guestEmail,
        b.guestPhone,
        b.guestsCount,
        b.propertyName,
        b.checkInDate,
        b.checkOutDate,
        b.paymentMethod,
        b.transactionId,
        b.totalAmount,
      ]),
    ];
    rowCount += bookings.length;
    valueData.push({
      range: `'Guest Information'!A1`,
      values: guestRows,
    });
  }

  if (reportType === 'Full Operations Workbook' || reportType === 'Property Metrics') {
    const metricRows: (string | number)[][] = [
      [
        'Unit ID',
        'Property Name',
        'Neighborhood',
        'Type',
        'Owner',
        'Bedrooms',
        'Sleeps',
        'Nightly Rate ($)',
        'Cleaning Fee ($)',
        '30-Day Occupancy (%)',
        'YTD Revenue ($)',
        'Guest Rating',
        'Review Count',
        'Status',
      ],
      ...properties.map((p) => [
        p.id,
        p.name,
        p.neighborhood,
        p.type,
        p.ownerName,
        p.bedrooms,
        p.sleeps,
        p.pricePerNight,
        p.cleaningFee,
        p.occupancyRate30d,
        p.monthlyRevenueYTD,
        p.rating,
        p.reviewCount,
        p.status,
      ]),
    ];
    rowCount += properties.length;
    valueData.push({
      range: `'Property Metrics'!A1`,
      values: metricRows,
    });
  }

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueData,
      }),
    }
  );

  // Organize exported spreadsheet inside "/Rental Units" folder in Google Drive
  try {
    const rootFolder = await ensureRentalUnitsRootFolder(token);
    await moveFileToDriveFolder(token, spreadsheetId, rootFolder.id);
  } catch (err) {
    console.warn('Spreadsheet created in Drive root (could not move to Rental Units):', err);
  }

  return { spreadsheetId, spreadsheetUrl, title, rowCount };
}

// ============================================================
// 3. GOOGLE CALENDAR — Per-Unit Calendars, Owner Sharing & Bookings
// ============================================================

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

export async function ensureUnitGoogleCalendar(
  token: string,
  property: Property
): Promise<{ calendarId: string; calendarUrl: string; sharedWithOwner: boolean }> {
  const targetSummary = `OC Rental Pro - ${property.name}`;
  let calendarId = property.googleCalendarId;

  if (!calendarId) {
    const list = await workspaceFetch(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=100',
      token
    );
    const existing = (list?.items || []).find(
      (c: { summary?: string; id?: string }) => c.summary === targetSummary
    );

    if (existing?.id) {
      calendarId = existing.id;
    } else {
      const created = await workspaceFetch(
        'https://www.googleapis.com/calendar/v3/calendars',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            summary: targetSummary,
            description: `OC Rental Pro automated booking calendar for ${property.name} (${property.address}, ${property.city}, ${property.state}). Shared with property owner ${property.ownerName}.`,
            timeZone: 'America/New_York',
          }),
        }
      );
      calendarId = created.id;
    }
  }

  let sharedWithOwner = Boolean(property.googleCalendarSharedWithOwner);
  if (calendarId && property.ownerEmail && property.ownerEmail.includes('@')) {
    try {
      await workspaceFetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/acl`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            role: 'reader',
            scope: {
              type: 'user',
              value: property.ownerEmail,
            },
          }),
        }
      );
      sharedWithOwner = true;
    } catch (err) {
      console.warn(`Could not add calendar ACL for owner ${property.ownerEmail}:`, err);
    }
  }

  const calendarUrl = `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(calendarId!)}&ctz=America%2FNew_York`;
  return { calendarId: calendarId!, calendarUrl, sharedWithOwner };
}

export async function syncBookingToUnitCalendar(
  token: string,
  calendarId: string,
  booking: Booking,
  property: Property
): Promise<{ eventId: string; eventUrl: string }> {
  const startDateTime = `${booking.checkInDate}T16:00:00-04:00`;
  const endDateTime = `${booking.checkOutDate}T10:00:00-04:00`;

  const description = [
    `OC Rental Pro Booking Confirmation: ${booking.id}`,
    `Property: ${property.name} (${property.address})`,
    `Guest: ${booking.guestName}`,
    `Guests: ${booking.guestsCount} | Nights: ${booking.nights}`,
    `Channel: ${booking.channel}`,
    `Guest Phone: ${booking.guestPhone}`,
    `Guest Email: ${booking.guestEmail}`,
    `Smart Lock Door Code: ${booking.doorCode}`,
    `Total Paid: $${booking.totalAmount.toFixed(2)}`,
  ].join('\n');

  const event = await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: `[Booked] ${booking.guestName} (${booking.guestsCount} guests) - ${booking.id}`,
        location: `${property.address}, ${property.city}, ${property.state} ${property.zip}`,
        description,
        start: { dateTime: startDateTime, timeZone: 'America/New_York' },
        end: { dateTime: endDateTime, timeZone: 'America/New_York' },
      }),
    }
  );

  return {
    eventId: event.id,
    eventUrl: event.htmlLink,
  };
}

export async function listUnitCalendarEvents(
  token: string,
  calendarId: string
): Promise<GoogleCalendarEventItem[]> {
  const data = await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?singleEvents=true&orderBy=startTime&maxResults=25`,
    token
  );
  return data?.items || [];
}

// ============================================================
// 4. GOOGLE TASKS — Cleaning & Maintenance Request Tracking
// ============================================================

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
  updated?: string;
  taskListId: string;
  category: 'cleaning' | 'maintenance';
}

export async function ensureOperationsTaskList(
  token: string,
  category: 'cleaning' | 'maintenance'
): Promise<{ id: string; title: string }> {
  const targetTitle =
    category === 'cleaning'
      ? 'OC Rental Pro - Cleaning Requests'
      : 'OC Rental Pro - Maintenance Requests';

  const lists = await workspaceFetch(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=50',
    token
  );
  const existing = (lists?.items || []).find(
    (l: { title?: string }) => l.title === targetTitle
  );
  if (existing) {
    return { id: existing.id, title: existing.title };
  }

  const created = await workspaceFetch(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    token,
    {
      method: 'POST',
      body: JSON.stringify({ title: targetTitle }),
    }
  );
  return { id: created.id, title: created.title };
}

export async function listOperationsGoogleTasks(
  token: string
): Promise<{
  cleaningListId: string;
  maintenanceListId: string;
  tasks: GoogleTaskItem[];
}> {
  const [cleaningList, maintenanceList] = await Promise.all([
    ensureOperationsTaskList(token, 'cleaning'),
    ensureOperationsTaskList(token, 'maintenance'),
  ]);

  const [cleaningRes, maintenanceRes] = await Promise.all([
    workspaceFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(cleaningList.id)}/tasks?showCompleted=true&showHidden=true&maxResults=50`,
      token
    ),
    workspaceFetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(maintenanceList.id)}/tasks?showCompleted=true&showHidden=true&maxResults=50`,
      token
    ),
  ]);

  const cleaningTasks: GoogleTaskItem[] = (cleaningRes?.items || []).map((t: any) => ({
    ...t,
    taskListId: cleaningList.id,
    category: 'cleaning' as const,
  }));

  const maintenanceTasks: GoogleTaskItem[] = (maintenanceRes?.items || []).map((t: any) => ({
    ...t,
    taskListId: maintenanceList.id,
    category: 'maintenance' as const,
  }));

  return {
    cleaningListId: cleaningList.id,
    maintenanceListId: maintenanceList.id,
    tasks: [...cleaningTasks, ...maintenanceTasks],
  };
}

export async function createOperationsGoogleTask(
  token: string,
  request: Omit<ServiceRequest, 'id' | 'status' | 'createdAt'>
): Promise<{ taskId: string; taskListId: string }> {
  const list = await ensureOperationsTaskList(token, request.type);

  const notes = [
    `Property: ${request.propertyName}`,
    `Priority: ${request.priority}`,
    `Assigned To: ${request.assigneeName} (${request.assigneeEmail})`,
    `Details: ${request.description}`,
  ].join('\n');

  const dueRfc3339 = request.dueDate ? `${request.dueDate}T12:00:00.000Z` : undefined;

  const created = await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(list.id)}/tasks`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        title: `[${request.propertyName}] ${request.title}`,
        notes,
        ...(dueRfc3339 ? { due: dueRfc3339 } : {}),
      }),
    }
  );

  return { taskId: created.id, taskListId: list.id };
}

export async function updateGoogleTaskStatus(
  token: string,
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
}

export async function deleteGoogleTask(
  token: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    token,
    { method: 'DELETE' }
  );
}

// ============================================================
// 5. GMAIL — Dispatch Cleaning & Maintenance Request Emails
// ============================================================

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  token: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const mime = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  const raw = encodeBase64Url(mime);

  return workspaceFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', token, {
    method: 'POST',
    body: JSON.stringify({ raw }),
  });
}

// ============================================================
// 6. GOOGLE DOCS — Owner Property Management Contracts
// ============================================================

export async function createOwnerContractGoogleDoc(
  token: string,
  property: Property,
  managementFeePercent = 15
): Promise<{
  documentId: string;
  documentUrl: string;
  title: string;
  folderId: string;
  folderUrl: string;
}> {
  const title = `Property Management Agreement - ${property.name} (${property.ownerName})`;

  // 1. Create empty Google Doc
  const doc = await workspaceFetch('https://docs.googleapis.com/v1/documents', token, {
    method: 'POST',
    body: JSON.stringify({ title }),
  });

  const documentId: string = doc.documentId;
  const effectiveDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const contractText = [
    `OC RENTAL PRO LLC — VACATION RENTAL PROPERTY MANAGEMENT AGREEMENT`,
    ``,
    `Effective Date: ${effectiveDate}`,
    `Property Management Company: OC Rental Pro LLC (6701 Coastal Highway, Ocean City, MD 21842)`,
    `Property Owner: ${property.ownerName} (${property.ownerEmail || 'Owner on File'})`,
    `Managed Residence: ${property.name}`,
    `Property Address: ${property.address}, ${property.city}, ${property.state} ${property.zip}`,
    `Neighborhood / Type: ${property.neighborhood} — ${property.type} (${property.bedrooms} BR / ${property.bathrooms} BA, Sleeps ${property.sleeps})`,
    ``,
    `1. APPOINTMENT & SCOPE OF SERVICES`,
    `Owner hereby appoints OC Rental Pro LLC ("Manager") as the exclusive short-term vacation rental manager for the Managed Residence. Manager shall handle dynamic pricing, multi-channel listing distribution (Direct, Airbnb, VRBO, Booking.com), real-time Google Calendar booking synchronization, 24/7 Ocean City guest support, keyless smart lock management (${property.checkInInstructions.smartLockModel}), and professional turnover housekeeping.`,
    ``,
    `2. MANAGEMENT COMMISSION & OWNER PAYOUTS`,
    `Manager shall retain a full-service management fee equal to ${managementFeePercent}% of gross nightly rental revenue. The remaining ${100 - managementFeePercent}% net owner proceeds shall be disbursed via ACH direct deposit on the 5th business day of each month along with an itemized Google Sheets revenue statement.`,
    `Base Nightly Target Rate: $${property.pricePerNight}/night | Guest Cleaning Fee: $${property.cleaningFee} | Damage Protection Waiver: $${property.damageWaiverFee}.`,
    ``,
    `3. TAXES & MUNICIPAL COMPLIANCE`,
    `Manager shall collect and remit applicable Maryland State Sales Tax (6%) and Worcester County / Town of Ocean City Room Tax (5%) on all direct reservations and maintain local rental compliance.`,
    ``,
    `4. MAINTENANCE, CLEANING & GOOGLE WORKSPACE TRANSPARENCY`,
    `Manager is authorized to dispatch vetted Ocean City cleaners and maintenance technicians for routine turnovers and urgent repairs up to $350 per incident without prior approval. All unit documents are stored in Google Drive under "/Rental Units/${property.name}", and live bookings are shared via the unit's dedicated Google Calendar.`,
    ``,
    `5. OWNER PERSONAL USE`,
    `Owner may reserve personal stays at any time via the OC Rental Pro Owner Portal, subject to existing confirmed guest reservations. Owner blocks immediately synchronize across all booking channels.`,
    ``,
    `6. SIGNATURES`,
    `Owner Signature: _______________________________   Date: _______________`,
    `Printed Name: ${property.ownerName}`,
    ``,
    `OC Rental Pro LLC: _____________________________   Date: ${effectiveDate}`,
    `Authorized Representative: Alex Vance, Operations Director`,
    ``,
  ].join('\n');

  // 2. Populate contract body via Docs batchUpdate
  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: contractText,
            },
          },
          {
            updateParagraphStyle: {
              range: { startIndex: 1, endIndex: 67 },
              paragraphStyle: { namedStyleType: 'HEADING_1' },
              fields: 'namedStyleType',
            },
          },
        ],
      }),
    }
  );

  // 3. Ensure "/Rental Units/<unit name>" folder exists & move contract into it
  const { unitFolder } = await ensureUnitDriveFolder(token, property.name);
  await moveFileToDriveFolder(token, documentId, unitFolder.id);

  // 4. Share contract doc with property owner if email is present
  if (property.ownerEmail) {
    await shareDriveFileWithEmail(token, documentId, property.ownerEmail, 'commenter');
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    title,
    folderId: unitFolder.id,
    folderUrl: unitFolder.webViewLink || `https://drive.google.com/drive/folders/${unitFolder.id}`,
  };
}

export async function readGoogleDocText(
  token: string,
  documentId: string
): Promise<{ title: string; paragraphs: string[]; documentUrl: string }> {
  const doc = await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${documentId}`,
    token
  );

  const paragraphs: string[] = [];
  const elements = doc?.body?.content || [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      const line = el.paragraph.elements
        .map((pe: any) => pe.textRun?.content || '')
        .join('')
        .replace(/\n$/, '');
      paragraphs.push(line);
    }
  }

  return {
    title: doc?.title || 'Owner Management Contract',
    paragraphs,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

export async function createCustomContractGoogleDoc(
  token: string,
  params: {
    title: string;
    renderedBody: string;
    property?: Property;
    shareWithEmail?: string;
  }
): Promise<{
  documentId: string;
  documentUrl: string;
  title: string;
  folderId?: string;
  folderUrl?: string;
}> {
  const doc = await workspaceFetch('https://docs.googleapis.com/v1/documents', token, {
    method: 'POST',
    body: JSON.stringify({ title: params.title }),
  });

  const documentId: string = doc.documentId;
  const firstLineEnd = Math.max(2, (params.renderedBody.split('\n')[0]?.length || 1) + 1);

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: params.renderedBody,
            },
          },
          {
            updateParagraphStyle: {
              range: { startIndex: 1, endIndex: firstLineEnd },
              paragraphStyle: { namedStyleType: 'HEADING_1' },
              fields: 'namedStyleType',
            },
          },
        ],
      }),
    }
  );

  let folderId: string | undefined;
  let folderUrl: string | undefined;

  if (params.property) {
    try {
      const { unitFolder } = await ensureUnitDriveFolder(token, params.property.name);
      await moveFileToDriveFolder(token, documentId, unitFolder.id);
      folderId = unitFolder.id;
      folderUrl =
        unitFolder.webViewLink || `https://drive.google.com/drive/folders/${unitFolder.id}`;
    } catch (err) {
      console.warn('Could not move custom contract into unit Drive folder:', err);
    }
  }

  if (params.shareWithEmail && params.shareWithEmail.includes('@')) {
    await shareDriveFileWithEmail(token, documentId, params.shareWithEmail, 'commenter');
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    title: params.title,
    folderId,
    folderUrl,
  };
}

// ============================================================
// 7. GOOGLE MEET — Owner Consultations & Virtual Walkthroughs
// ============================================================

export async function createGoogleMeetSpace(token: string): Promise<{
  meetingUri: string;
  meetingCode: string;
  name: string;
}> {
  const space = await workspaceFetch('https://meet.googleapis.com/v2/spaces', token, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  return {
    name: space.name,
    meetingUri: space.meetingUri,
    meetingCode: space.meetingCode,
  };
}
