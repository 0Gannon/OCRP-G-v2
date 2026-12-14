import React, { useState } from 'react';
import { 
  Building2, 
  Calendar, 
  Layers, 
  RefreshCw, 
  CheckCircle2, 
  Copy, 
  DollarSign, 
  TrendingUp, 
  Users, 
  Search, 
  Check,
  Sparkles,
  FileText,
  Sliders,
  UserPlus,
} from 'lucide-react';
import {
  Property,
  Booking,
  AutomatedMessageTemplate,
  ChannelConnection,
  PropertyStatus,
  ServiceRequest,
  ExportedSheetRecord,
  MeetSessionRecord,
  ContractTemplate,
  ContactGroup,
  ContactGroupMember,
  ManagerActionTask,
  RoutingRule,
  StaffMessage,
  DispatchLogEntry,
} from '../types';
import { syncChannelCalendar, sendAutomatedMessage } from '../services/api';
import { WorkspaceHubPanel } from './WorkspaceHubPanel';
import { WorkspaceConfirmAction } from './WorkspaceConfirmModal';
import { ContractAndTemplateStudio } from './ContractAndTemplateStudio';
import { GroupsAndRoutingPanel } from './GroupsAndRoutingPanel';

interface MultiPropertyDashboardProps {
  properties: Property[];
  onUpdateProperties: (properties: Property[]) => void;
  bookings: Booking[];
  onUpdateBookings: (bookings: Booking[]) => void;
  messageTemplates: AutomatedMessageTemplate[];
  onUpdateMessageTemplates: (templates: AutomatedMessageTemplate[]) => void;
  contractTemplates: ContractTemplate[];
  onUpdateContractTemplates: (templates: ContractTemplate[]) => void;
  contactGroups: ContactGroup[];
  onUpdateContactGroups: (groups: ContactGroup[]) => void;
  channelConnections: ChannelConnection[];
  onUpdateChannelConnections: (channels: ChannelConnection[]) => void;
  onSelectPropertyToView: (property: Property) => void;
  googleUserEmail: string | null;
  googleToken: string | null;
  isSigningInGoogle: boolean;
  onGoogleSignIn: () => void;
  onTokenExpired: () => void;
  onRequestConfirm: (action: WorkspaceConfirmAction) => void;
  serviceRequests: ServiceRequest[];
  onUpdateServiceRequests: (requests: ServiceRequest[]) => void;
  managerTasks: ManagerActionTask[];
  routingRules: RoutingRule[];
  staffMessages: StaffMessage[];
  dispatchLogs: DispatchLogEntry[];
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
  exportedSheets: ExportedSheetRecord[];
  onUpdateExportedSheets: (sheets: ExportedSheetRecord[]) => void;
  meetSessions: MeetSessionRecord[];
  onUpdateMeetSessions: (sessions: MeetSessionRecord[]) => void;
}

export const MultiPropertyDashboard: React.FC<MultiPropertyDashboardProps> = ({
  properties,
  onUpdateProperties,
  bookings,
  onUpdateBookings,
  messageTemplates,
  onUpdateMessageTemplates,
  contractTemplates,
  onUpdateContractTemplates,
  contactGroups,
  onUpdateContactGroups,
  channelConnections,
  onUpdateChannelConnections,
  onSelectPropertyToView,
  googleUserEmail,
  googleToken,
  isSigningInGoogle,
  onGoogleSignIn,
  onTokenExpired,
  onRequestConfirm,
  serviceRequests,
  onUpdateServiceRequests,
  managerTasks,
  routingRules,
  staffMessages,
  dispatchLogs,
  onAssignRequest,
  onListForClaim,
  onCreateRequest,
  onSaveRoutingRules,
  onSendManagerMessage,
  exportedSheets,
  onUpdateExportedSheets,
  meetSessions,
  onUpdateMeetSessions,
}) => {
  const [activeTab, setActiveTab] = useState<
    'operations' | 'contracts' | 'groups' | 'workspace' | 'properties' | 'channels' | 'bookings'
  >('operations');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('All');
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [copiedFeedId, setCopiedFeedId] = useState<string | null>(null);
  const [dispatchStatus, setDispatchStatus] = useState<string | null>(null);

  const pendingAssignCount = serviceRequests.filter(
    (r) =>
      r.assignmentStatus !== 'open_for_claim' &&
      r.workStatus !== 'open_for_claim' &&
      (r.assignmentStatus === 'unassigned' ||
        r.workStatus === 'pending_assignment' ||
        !r.assigneeId)
  ).length;

  // Quick stats
  const totalMonthlyRev = properties.reduce((acc, p) => acc + p.monthlyRevenueYTD / 10, 0);
  const avgOccupancy = Math.round(properties.reduce((acc, p) => acc + p.occupancyRate30d, 0) / properties.length);
  const totalBeds = properties.reduce((acc, p) => acc + p.bedrooms, 0);

  const handleSyncAll = async () => {
    setIsSyncingAll(true);
    try {
      await Promise.all(
        channelConnections.map(c => syncChannelCalendar('all', c.channelName))
      );
      const updatedChannels = channelConnections.map(c => ({
        ...c,
        status: 'Synced' as const,
        lastSyncTime: 'Just now',
      }));
      onUpdateChannelConnections(updatedChannels);
    } catch (e) {
      console.error('Sync failed', e);
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleCopyFeed = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedFeedId(id);
    setTimeout(() => setCopiedFeedId(null), 2500);
  };

  const handleTogglePropertyStatus = (propertyId: string, currentStatus: PropertyStatus) => {
    const nextStatus: PropertyStatus = 
      currentStatus === 'active' ? 'maintenance' : currentStatus === 'maintenance' ? 'owner_block' : 'active';
    
    const updated = properties.map(p => p.id === propertyId ? { ...p, status: nextStatus } : p);
    onUpdateProperties(updated);
  };

  const filteredProperties = properties.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.address.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesArea = selectedNeighborhood === 'All' || p.neighborhood === selectedNeighborhood;
    return matchesSearch && matchesArea;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-200">
      {/* Top Banner / Operations Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            Operations Lead: Alex Vance · Ocean City HQ
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Multi-Property Management Console
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time channel synchronization, automated guest communication triggers, and portfolio occupancy.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSyncAll}
            disabled={isSyncingAll}
            className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              isSyncingAll
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-teal-600 hover:bg-teal-700 text-white shadow-md shadow-teal-600/30'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isSyncingAll ? 'animate-spin' : ''}`} />
            <span>{isSyncingAll ? 'Syncing Channels...' : 'Sync All Channels Now'}</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Portfolio Units</span>
            <Building2 className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {properties.length} Active
          </div>
          <span className="text-[11px] text-teal-700 font-semibold mt-1 block">
            {totalBeds} Total Bedrooms Managed
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>30-Day Occupancy</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {avgOccupancy}%
          </div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            +14% vs. Ocean City Market Avg
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Est. 30-Day Revenue</span>
            <DollarSign className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            ${Math.round(totalMonthlyRev).toLocaleString()}
          </div>
          <span className="text-[11px] text-teal-600 font-semibold mt-1 block">
            0% double-booking incidents
          </span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Channel Feeds Live</span>
            <Layers className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            4 OTAs
          </div>
          <span className="text-[11px] text-sky-600 font-semibold mt-1 block">
            Direct · Airbnb · VRBO · Booking
          </span>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex space-x-5 min-w-max">
          <button
            onClick={() => setActiveTab('operations')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'operations'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Sliders className="w-4 h-4 text-teal-600" />
            <span>Routing & Assignments</span>
            {pendingAssignCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold">
                {pendingAssignCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('contracts')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'contracts'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Contracts & Templates</span>
          </button>

          <button
            onClick={() => setActiveTab('groups')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'groups'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Contact Groups ({contactGroups.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('workspace')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'workspace'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Google Workspace Hub</span>
            <span className="px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">
              7 Apps
            </span>
          </button>

          <button
            onClick={() => setActiveTab('properties')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'properties'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Properties ({properties.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('channels')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'channels'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Channel Sync</span>
          </button>

          <button
            onClick={() => setActiveTab('bookings')}
            className={`pb-4 px-1 border-b-2 font-bold text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'bookings'
                ? 'border-teal-600 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Reservations ({bookings.length})</span>
          </button>
        </nav>
      </div>

      {/* Tab: Operations Routing & Manager Assignment Queue */}
      {activeTab === 'operations' && (
        <GroupsAndRoutingPanel
          mode="operations"
          properties={properties}
          contactGroups={contactGroups}
          onUpdateContactGroups={onUpdateContactGroups}
          serviceRequests={serviceRequests}
          managerTasks={managerTasks}
          routingRules={routingRules}
          staffMessages={staffMessages}
          messageTemplates={messageTemplates}
          onAssignRequest={onAssignRequest}
          onListForClaim={onListForClaim}
          onCreateRequest={onCreateRequest}
          onSaveRoutingRules={onSaveRoutingRules}
          onSendManagerMessage={onSendManagerMessage}
          googleToken={googleToken}
          onTokenExpired={onTokenExpired}
          onRequestConfirm={onRequestConfirm}
          onUpdateServiceRequests={onUpdateServiceRequests}
        />
      )}

      {/* Tab: Contract Builder & Multi-Audience Communication Templates */}
      {activeTab === 'contracts' && (
        <ContractAndTemplateStudio
          properties={properties}
          onUpdateProperties={onUpdateProperties}
          bookings={bookings}
          contractTemplates={contractTemplates}
          onUpdateContractTemplates={onUpdateContractTemplates}
          messageTemplates={messageTemplates}
          onUpdateMessageTemplates={onUpdateMessageTemplates}
          dispatchLogs={dispatchLogs}
          googleToken={googleToken}
          onGoogleSignIn={onGoogleSignIn}
          onTokenExpired={onTokenExpired}
          onRequestConfirm={onRequestConfirm}
        />
      )}

      {/* Tab: Contact Groups Directory */}
      {activeTab === 'groups' && (
        <GroupsAndRoutingPanel
          mode="groups"
          properties={properties}
          contactGroups={contactGroups}
          onUpdateContactGroups={onUpdateContactGroups}
          serviceRequests={serviceRequests}
          managerTasks={managerTasks}
          routingRules={routingRules}
          staffMessages={staffMessages}
          messageTemplates={messageTemplates}
          onAssignRequest={onAssignRequest}
          onListForClaim={onListForClaim}
          onCreateRequest={onCreateRequest}
          onSaveRoutingRules={onSaveRoutingRules}
          onSendManagerMessage={onSendManagerMessage}
          googleToken={googleToken}
          onTokenExpired={onTokenExpired}
          onRequestConfirm={onRequestConfirm}
          onUpdateServiceRequests={onUpdateServiceRequests}
        />
      )}

      {/* Tab: Google Workspace Hub */}
      {activeTab === 'workspace' && (
        <WorkspaceHubPanel
          googleUserEmail={googleUserEmail}
          googleToken={googleToken}
          isSigningInGoogle={isSigningInGoogle}
          onGoogleSignIn={onGoogleSignIn}
          onTokenExpired={onTokenExpired}
          onRequestConfirm={onRequestConfirm}
          properties={properties}
          onUpdateProperties={onUpdateProperties}
          bookings={bookings}
          onUpdateBookings={onUpdateBookings}
          serviceRequests={serviceRequests}
          onUpdateServiceRequests={onUpdateServiceRequests}
          exportedSheets={exportedSheets}
          onUpdateExportedSheets={onUpdateExportedSheets}
          meetSessions={meetSessions}
          onUpdateMeetSessions={onUpdateMeetSessions}
        />
      )}

      {/* Tab 1: Properties Directory & Status Controls */}
      {activeTab === 'properties' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search by property name or street..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-teal-500"
              />
            </div>

            <select
              value={selectedNeighborhood}
              onChange={(e) => setSelectedNeighborhood(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
            >
              <option value="All">All Neighborhoods</option>
              <option value="Downtown Boardwalk">Downtown Boardwalk</option>
              <option value="Midtown Ocean City">Midtown Ocean City</option>
              <option value="North Ocean City">North Ocean City</option>
              <option value="West Ocean City">West Ocean City</option>
              <option value="Ocean Pines">Ocean Pines</option>
              <option value="Fenwick Island">Fenwick Island</option>
            </select>
          </div>

          {/* Properties Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Property</th>
                    <th className="py-3.5 px-4">Neighborhood & Type</th>
                    <th className="py-3.5 px-4">Nightly Rate</th>
                    <th className="py-3.5 px-4">Occupancy (30d)</th>
                    <th className="py-3.5 px-4">Operational Status</th>
                    <th className="py-3.5 px-4">Channel Sync</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredProperties.map((prop) => (
                    <tr key={prop.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={prop.images[0]?.url}
                            alt=""
                            className="w-12 h-12 rounded-xl object-cover shrink-0"
                          />
                          <div>
                            <span className="font-bold text-slate-900 block">{prop.name}</span>
                            <span className="text-[11px] text-slate-400">{prop.address}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 block">{prop.neighborhood}</span>
                        <span className="text-[11px] text-slate-500">{prop.type} · {prop.bedrooms} Bed</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900">${prop.pricePerNight}</span>
                        <span className="text-slate-400 text-[10px]"> / night</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-500 rounded-full"
                              style={{ width: `${prop.occupancyRate30d}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-800">{prop.occupancyRate30d}%</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleTogglePropertyStatus(prop.id, prop.status)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize transition-colors ${
                            prop.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : prop.status === 'maintenance'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                          title="Click to cycle status: Active -> Maintenance -> Owner Block"
                        >
                          ● {prop.status.replace('_', ' ')}
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{prop.lastChannelSync}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onSelectPropertyToView(prop)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
                        >
                          View Listing
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Channel Manager & Calendar Sync */}
      {activeTab === 'channels' && (
        <div className="space-y-8">
          {/* Channel Connection Statuses */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {channelConnections.map((channel) => (
              <div key={channel.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-base text-slate-900">{channel.channelName}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    {channel.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div className="flex justify-between">
                    <span>Active Listings:</span>
                    <span className="font-bold text-slate-800">{channel.activeListingsCount} units</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Frequency:</span>
                    <span className="font-medium text-slate-700">{channel.syncFrequency}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Synced:</span>
                    <span className="text-teal-700 font-semibold">{channel.lastSyncTime}</span>
                  </div>
                </div>

                <button
                  onClick={() => syncChannelCalendar('all', channel.channelName)}
                  className="w-full py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
                  <span>Sync {channel.channelName} Feed</span>
                </button>
              </div>
            ))}
          </div>

          {/* 2-Way iCal Feeds Directory */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                2-Way iCal Calendar Synchronization Engine
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Import calendar URLs from Airbnb, VRBO, or Booking.com, and export OC Rental Pro direct reservation calendars to eliminate double-bookings.
              </p>
            </div>

            <div className="space-y-3">
              {properties.slice(0, 4).map((p) => (
                <div key={p.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm text-slate-900">{p.name}</h4>
                    <div className="mt-1 flex flex-col sm:flex-row gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-[11px] truncate max-w-md">
                        <span className="text-slate-400 font-sans font-semibold">Export iCal:</span>
                        <span className="truncate">{p.iCalExportUrl}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleCopyFeed(p.iCalExportUrl, p.id)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition-colors"
                    >
                      {copiedFeedId === p.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span>Copy Feed URL</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => syncChannelCalendar(p.id, 'Airbnb', p.iCalImportUrl)}
                      className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
                    >
                      Sync Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Visual Channel Reservation Matrix */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Real-Time Channel Availability Calendar
                </h3>
                <p className="text-xs text-slate-500">
                  Color-coded reservations synced across channels.
                </p>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="flex items-center gap-1 text-sky-700">
                  <span className="w-3 h-3 rounded-full bg-sky-500"></span> Direct (OC Rental Pro)
                </span>
                <span className="flex items-center gap-1 text-rose-700">
                  <span className="w-3 h-3 rounded-full bg-rose-500"></span> Airbnb
                </span>
                <span className="flex items-center gap-1 text-blue-700">
                  <span className="w-3 h-3 rounded-full bg-blue-500"></span> VRBO
                </span>
                <span className="flex items-center gap-1 text-emerald-700">
                  <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Booking.com
                </span>
              </div>
            </div>

            {/* Matrix Rows */}
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
              {properties.slice(0, 5).map((p) => (
                <div key={p.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div className="w-64 shrink-0">
                    <span className="font-bold text-xs text-slate-900 block truncate">{p.name}</span>
                    <span className="text-[10px] text-slate-400">{p.neighborhood}</span>
                  </div>

                  <div className="flex-1 flex flex-wrap gap-2">
                    {p.channelReservations.map((res, i) => (
                      <div
                        key={i}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-1.5 shadow-2xs"
                        style={{ backgroundColor: res.color }}
                      >
                        <span>{res.channel}: {res.guestName}</span>
                        <span className="opacity-75 font-normal">({res.startDate} to {res.endDate})</span>
                      </div>
                    ))}
                    {p.channelReservations.length === 0 && (
                      <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md">
                        Open for bookings
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Reservations & Keyless Access Log */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          {dispatchStatus && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{dispatchStatus}</span>
            </div>
          )}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Reservation ID</th>
                    <th className="py-3.5 px-4">Property</th>
                    <th className="py-3.5 px-4">Guest</th>
                    <th className="py-3.5 px-4">Stay Dates</th>
                    <th className="py-3.5 px-4">Channel</th>
                    <th className="py-3.5 px-4">Smart Lock Code</th>
                    <th className="py-3.5 px-4">Amount</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {b.id}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">{b.propertyName}</span>
                        <span className="text-[11px] text-slate-400">{b.propertyNeighborhood}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 block">{b.guestName}</span>
                        <span className="text-[11px] text-slate-400">{b.guestPhone}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 block">{b.checkInDate} → {b.checkOutDate}</span>
                        <span className="text-[11px] text-slate-400">{b.nights} nights ({b.guestsCount} guests)</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-semibold text-[11px]">
                          {b.channel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono font-black text-sm bg-slate-100 px-2 py-0.5 rounded-md text-slate-800">
                          {b.doorCode}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        ${b.totalAmount.toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            sendAutomatedMessage({
                              templateId: 'Door Code Resend',
                              guestName: b.guestName,
                              guestEmail: b.guestEmail,
                              guestPhone: b.guestPhone,
                              propertyName: b.propertyName,
                              checkInDate: b.checkInDate,
                              doorCode: b.doorCode,
                            });
                            setDispatchStatus(`Resent smart lock access code (${b.doorCode}) to ${b.guestName}.`);
                            setTimeout(() => setDispatchStatus(null), 4000);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-[11px] transition-colors"
                        >
                          Resend Code
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
