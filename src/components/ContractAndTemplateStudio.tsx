import React, { useMemo, useState } from 'react';
import {
  FileText,
  MessageSquare,
  Plus,
  Save,
  Copy,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Send,
  Users,
  Building2,
  Wrench,
  ClipboardCheck,
  Briefcase,
  ExternalLink,
  Clock,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import {
  AutomatedMessageTemplate,
  Booking,
  CommunicationAudience,
  ContractCategory,
  ContractTemplate,
  DispatchLogEntry,
  Property,
} from '../types';
import { WorkspaceConfirmAction } from './WorkspaceConfirmModal';
import { createCustomContractGoogleDoc, WorkspaceAuthError } from '../services/googleWorkspace';

interface ContractAndTemplateStudioProps {
  properties: Property[];
  onUpdateProperties: (properties: Property[]) => void;
  bookings: Booking[];
  contractTemplates: ContractTemplate[];
  onUpdateContractTemplates: (templates: ContractTemplate[]) => void;
  messageTemplates: AutomatedMessageTemplate[];
  onUpdateMessageTemplates: (templates: AutomatedMessageTemplate[]) => void;
  dispatchLogs: DispatchLogEntry[];
  googleToken: string | null;
  onGoogleSignIn: () => void;
  onTokenExpired: () => void;
  onRequestConfirm: (action: WorkspaceConfirmAction) => void;
}

const CONTRACT_VARIABLES = [
  '{{effective_date}}',
  '{{owner_name}}',
  '{{owner_email}}',
  '{{guest_name}}',
  '{{guest_email}}',
  '{{guest_phone}}',
  '{{vendor_name}}',
  '{{property_name}}',
  '{{property_address}}',
  '{{neighborhood}}',
  '{{property_type}}',
  '{{bedrooms}}',
  '{{bathrooms}}',
  '{{sleeps}}',
  '{{nightly_rate}}',
  '{{cleaning_fee}}',
  '{{damage_waiver}}',
  '{{management_fee}}',
  '{{owner_net_percent}}',
  '{{booking_id}}',
  '{{check_in_date}}',
  '{{check_out_date}}',
  '{{nights}}',
  '{{guests_count}}',
  '{{total_amount}}',
  '{{door_code}}',
];

const MESSAGE_VARIABLES = [
  '{{guest_name}}',
  '{{owner_name}}',
  '{{assignee_name}}',
  '{{property_name}}',
  '{{property_address}}',
  '{{booking_id}}',
  '{{check_in_date}}',
  '{{check_out_date}}',
  '{{nights}}',
  '{{guests_count}}',
  '{{base_price}}',
  '{{total_amount}}',
  '{{owner_payout}}',
  '{{door_code}}',
  '{{wifi_network}}',
  '{{wifi_password}}',
  '{{parking_spot}}',
  '{{due_date}}',
  '{{priority}}',
  '{{task_title}}',
  '{{task_description}}',
  '{{channel}}',
];

const AUDIENCE_META: Record<
  CommunicationAudience,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  guest: {
    label: 'Guests',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: <Users className="w-3.5 h-3.5" />,
  },
  owner: {
    label: 'Owners',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Building2 className="w-3.5 h-3.5" />,
  },
  cleaner: {
    label: 'Cleaners',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: <ClipboardCheck className="w-3.5 h-3.5" />,
  },
  maintenance: {
    label: 'Maintenance Techs',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: <Wrench className="w-3.5 h-3.5" />,
  },
  vendor: {
    label: 'Vendors',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: <Briefcase className="w-3.5 h-3.5" />,
  },
};

function renderWithVars(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_m, key) => {
    const val = vars[key];
    return val !== undefined ? String(val) : `{{${key}}}`;
  });
}

export const ContractAndTemplateStudio: React.FC<ContractAndTemplateStudioProps> = ({
  properties,
  onUpdateProperties,
  bookings,
  contractTemplates,
  onUpdateContractTemplates,
  messageTemplates,
  onUpdateMessageTemplates,
  dispatchLogs,
  googleToken,
  onGoogleSignIn,
  onTokenExpired,
  onRequestConfirm,
}) => {
  const [studioTab, setStudioTab] = useState<'contracts' | 'comms' | 'logs'>('contracts');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Contract Builder State
  const [selectedContractId, setSelectedContractId] = useState<string>(
    contractTemplates[0]?.id || ''
  );
  const [previewPropertyId, setPreviewPropertyId] = useState<string>(
    properties[0]?.id || 'prop-1'
  );
  const [managementFeePct, setManagementFeePct] = useState<number>(15);
  const [showContractPreview, setShowContractPreview] = useState(false);

  const selectedContract = useMemo(
    () => contractTemplates.find((c) => c.id === selectedContractId) || contractTemplates[0],
    [contractTemplates, selectedContractId]
  );

  // Communication Template Studio State
  const [audienceFilter, setAudienceFilter] = useState<'all' | CommunicationAudience>('all');
  const [editingTemplate, setEditingTemplate] = useState<AutomatedMessageTemplate | null>(null);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [previewMessageTemplate, setPreviewMessageTemplate] =
    useState<AutomatedMessageTemplate | null>(null);

  const previewProperty =
    properties.find((p) => p.id === previewPropertyId) || properties[0];
  const previewBooking =
    bookings.find((b) => b.propertyId === previewProperty?.id) || bookings[0];

  const sampleVars = useMemo<Record<string, string | number>>(() => {
    const basePrice = previewBooking?.basePrice ?? (previewProperty?.pricePerNight || 350) * 3;
    const ownerPayout = (basePrice * ((100 - managementFeePct) / 100)).toFixed(2);
    return {
      effective_date: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
      owner_name: previewProperty?.ownerName || 'Capt. Dave Miller',
      owner_email: previewProperty?.ownerEmail || 'capt.dave@millermarine.com',
      guest_name: previewBooking?.guestName || 'Sarah Jenkins',
      guest_email: previewBooking?.guestEmail || 'sarah.jenkins@example.com',
      guest_phone: previewBooking?.guestPhone || '+1 (410) 555-0142',
      vendor_name: 'Maria Gonzalez (Coastal Housekeeping)',
      vendor_email: 'maria.clean@ocrentalpro.com',
      assignee_name: 'Maria Gonzalez',
      property_name: previewProperty?.name || 'The Grand Atlantic Penthouse',
      property_address: previewProperty
        ? `${previewProperty.address}, ${previewProperty.city}, ${previewProperty.state} ${previewProperty.zip}`
        : '1401 Boardwalk, Suite 801, Ocean City, MD 21842',
      neighborhood: previewProperty?.neighborhood || 'Downtown Boardwalk',
      property_type: previewProperty?.type || 'Oceanfront Condo',
      bedrooms: previewProperty?.bedrooms ?? 3,
      bathrooms: previewProperty?.bathrooms ?? 3,
      sleeps: previewProperty?.sleeps ?? 8,
      nightly_rate: previewProperty?.pricePerNight ?? 389,
      cleaning_fee: previewProperty?.cleaningFee ?? 185,
      damage_waiver: previewProperty?.damageWaiverFee ?? 49,
      management_fee: managementFeePct,
      owner_net_percent: 100 - managementFeePct,
      booking_id: previewBooking?.id || 'OCRP-748921',
      check_in_date: previewBooking?.checkInDate || '2026-12-18',
      check_out_date: previewBooking?.checkOutDate || '2026-12-21',
      nights: previewBooking?.nights ?? 3,
      guests_count: previewBooking?.guestsCount ?? 4,
      base_price: basePrice.toFixed(2),
      total_amount: (previewBooking?.totalAmount ?? 1555.12).toFixed(2),
      owner_payout: ownerPayout,
      door_code: previewBooking?.doorCode || '8392#',
      wifi_network: previewProperty?.checkInInstructions.wifiNetwork || 'GrandAtlantic_5G',
      wifi_password: previewProperty?.checkInInstructions.wifiPassword || 'OceanBreeze2026!',
      parking_spot:
        previewProperty?.checkInInstructions.parkingInstructions || 'Garage Spaces #801A & #801B',
      due_date: previewBooking?.checkOutDate || '2026-12-21',
      priority: 'Normal',
      task_title: 'Checkout Cleaning Turnover & Linen Staging',
      task_description:
        'Full 3BR/3BA sanitization, oceanfront balcony glass polish, and welcome pack restock.',
      channel: previewBooking?.channel || 'Direct (OC Rental Pro)',
    };
  }, [previewProperty, previewBooking, managementFeePct]);

  const handleUpdateSelectedContract = (patch: Partial<ContractTemplate>) => {
    if (!selectedContract) return;
    const updated = contractTemplates.map((c) =>
      c.id === selectedContract.id
        ? { ...c, ...patch, updatedAt: new Date().toISOString() }
        : c
    );
    onUpdateContractTemplates(updated);
  };

  const handleCreateNewContract = (category: ContractCategory) => {
    const newId = `ct-custom-${Date.now().toString(36)}`;
    const labelMap: Record<ContractCategory, string> = {
      owner_management: 'Custom Owner Management Contract',
      guest_rental: 'Custom Guest Vacation Rental Agreement',
      vendor_agreement: 'Custom Vendor / Field Partner SLA',
    };
    const newContract: ContractTemplate = {
      id: newId,
      name: `${labelMap[category]} (${contractTemplates.length + 1})`,
      category,
      description: 'Custom legal agreement template built in OC Rental Pro Contract Builder.',
      managementFeeDefault: category === 'owner_management' ? 15 : undefined,
      isDefault: false,
      updatedAt: new Date().toISOString(),
      bodyTemplate: `OC RENTAL PRO LLC — ${labelMap[category].toUpperCase()}

Effective Date: {{effective_date}}
Property: {{property_name}} ({{property_address}})
Party Name: ${category === 'owner_management' ? '{{owner_name}}' : category === 'guest_rental' ? '{{guest_name}}' : '{{vendor_name}}'}

1. TERMS & SCOPE
Enter your custom agreement clauses here. Use the merge variables toolbar above to auto-fill property, owner, guest, or booking details.

2. SIGNATURES
Authorized Signature: ___________________________   Date: {{effective_date}}`,
    };
    onUpdateContractTemplates([newContract, ...contractTemplates]);
    setSelectedContractId(newId);
    setNotice({ type: 'success', text: `Created new contract template "${newContract.name}".` });
  };

  const handleDuplicateContract = () => {
    if (!selectedContract) return;
    const copy: ContractTemplate = {
      ...selectedContract,
      id: `ct-copy-${Date.now().toString(36)}`,
      name: `${selectedContract.name} (Copy)`,
      isDefault: false,
      updatedAt: new Date().toISOString(),
    };
    onUpdateContractTemplates([copy, ...contractTemplates]);
    setSelectedContractId(copy.id);
    setNotice({ type: 'success', text: `Duplicated contract as "${copy.name}".` });
  };

  const handleDeleteContract = (id: string) => {
    const target = contractTemplates.find((c) => c.id === id);
    if (!target || target.isDefault) return;
    const remaining = contractTemplates.filter((c) => c.id !== id);
    onUpdateContractTemplates(remaining);
    setSelectedContractId(remaining[0]?.id || '');
    setNotice({ type: 'success', text: `Deleted template "${target.name}".` });
  };

  const handleExportContractToGoogleDoc = () => {
    if (!selectedContract || !previewProperty) return;
    if (!googleToken) {
      setNotice({
        type: 'error',
        text: 'Sign in with Google Workspace first to generate a live Google Doc contract.',
      });
      return;
    }

    const renderedBody = renderWithVars(selectedContract.bodyTemplate, sampleVars);
    const docTitle = `${selectedContract.name} - ${previewProperty.name}`;
    const shareEmail =
      selectedContract.category === 'owner_management'
        ? previewProperty.ownerEmail
        : selectedContract.category === 'guest_rental'
        ? previewBooking?.guestEmail
        : undefined;

    onRequestConfirm({
      title: 'Generate Contract in Google Docs',
      serviceBadges: ['Google Docs', 'Google Drive'],
      description: `Create a formatted Google Doc from "${selectedContract.name}" for ${previewProperty.name} and archive it in "/Rental Units/${previewProperty.name}".`,
      details: [
        `Document title: ${docTitle}`,
        `Target Drive folder: /Rental Units/${previewProperty.name}`,
        ...(shareEmail ? [`Share commenter access with: ${shareEmail}`] : []),
        ...(selectedContract.category === 'owner_management'
          ? ['Link this contract directly inside the Owner Portal for homeowner review']
          : []),
      ],
      confirmLabel: 'Create Google Doc Contract',
      onConfirm: async () => {
        try {
          const result = await createCustomContractGoogleDoc(googleToken, {
            title: docTitle,
            renderedBody,
            property: previewProperty,
            shareWithEmail: shareEmail,
          });
          if (selectedContract.category === 'owner_management') {
            onUpdateProperties(
              properties.map((p) =>
                p.id === previewProperty.id
                  ? {
                      ...p,
                      googleContractDocId: result.documentId,
                      googleContractDocUrl: result.documentUrl,
                      googleContractTitle: result.title,
                      googleContractStatus: 'Pending Owner Review',
                      googleContractUpdatedAt: new Date().toISOString(),
                      ...(result.folderId
                        ? {
                            googleDriveFolderId: result.folderId,
                            googleDriveFolderUrl: result.folderUrl,
                          }
                        : {}),
                    }
                  : p
              )
            );
          }
          setNotice({
            type: 'success',
            text: `Generated Google Doc "${result.title}" and saved in /Rental Units/${previewProperty.name}.`,
          });
        } catch (err) {
          if (err instanceof WorkspaceAuthError) {
            onTokenExpired();
          }
          setNotice({
            type: 'error',
            text: err instanceof Error ? err.message : 'Failed to create Google Doc contract.',
          });
        }
      },
    });
  };

  // Communication Template CRUD
  const filteredTemplates = useMemo(() => {
    if (audienceFilter === 'all') return messageTemplates;
    return messageTemplates.filter((t) => t.audience === audienceFilter);
  }, [messageTemplates, audienceFilter]);

  const handleOpenNewMessageTemplate = () => {
    setIsCreatingTemplate(true);
    setEditingTemplate({
      id: `tmpl-custom-${Date.now().toString(36)}`,
      audience: audienceFilter === 'all' ? 'owner' : audienceFilter,
      trigger: 'custom',
      title: '',
      channel: 'Email',
      timing: 'Triggered on demand or automated workflow',
      subject: '',
      bodyTemplate: '',
      isEnabled: true,
      lastDispatchedCount: 0,
    });
  };

  const handleSaveMessageTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || !editingTemplate.title.trim()) return;

    if (isCreatingTemplate) {
      onUpdateMessageTemplates([editingTemplate, ...messageTemplates]);
      setNotice({
        type: 'success',
        text: `Created new ${AUDIENCE_META[editingTemplate.audience].label} template "${editingTemplate.title}".`,
      });
    } else {
      onUpdateMessageTemplates(
        messageTemplates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t))
      );
      setNotice({
        type: 'success',
        text: `Saved changes to template "${editingTemplate.title}".`,
      });
    }
    setEditingTemplate(null);
    setIsCreatingTemplate(false);
  };

  const handleToggleMessageEnabled = (id: string) => {
    onUpdateMessageTemplates(
      messageTemplates.map((t) => (t.id === id ? { ...t, isEnabled: !t.isEnabled } : t))
    );
  };

  const handleDeleteMessageTemplate = (id: string) => {
    const target = messageTemplates.find((t) => t.id === id);
    if (!target || target.isSystem) return;
    onUpdateMessageTemplates(messageTemplates.filter((t) => t.id !== id));
    setNotice({ type: 'success', text: `Deleted template "${target.title}".` });
  };

  return (
    <div className="space-y-6">
      {/* Studio Sub-Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-3xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStudioTab('contracts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              studioTab === 'contracts'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Contract Builder ({contractTemplates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('comms')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              studioTab === 'comms'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Communication Templates ({messageTemplates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('logs')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              studioTab === 'logs'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Auto-Dispatch Log ({dispatchLogs.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Preview Property:</span>
          <select
            value={previewPropertyId}
            onChange={(e) => setPreviewPropertyId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 text-xs"
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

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
      {/* SUB-TAB 1: CONTRACT BUILDER                                       */}
      {/* ================================================================= */}
      {studioTab === 'contracts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 4 cols: Contract Library */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-2xs">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Contract Templates</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Build distinct legal agreements for property owners, short-term guests, and Ocean City service vendors.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateNewContract('owner_management')}
                  className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Owner Management Contract</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateNewContract('guest_rental')}
                  className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-bold flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Guest Rental Contract</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateNewContract('vendor_agreement')}
                  className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold flex items-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Cleaner / Vendor SLA</span>
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                {contractTemplates.map((ct) => {
                  const isSelected = ct.id === selectedContract?.id;
                  const catBadge =
                    ct.category === 'owner_management'
                      ? 'bg-amber-100 text-amber-800'
                      : ct.category === 'guest_rental'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-teal-100 text-teal-800';
                  const catLabel =
                    ct.category === 'owner_management'
                      ? 'Owner Contract'
                      : ct.category === 'guest_rental'
                      ? 'Guest Rental'
                      : 'Vendor SLA';
                  return (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => setSelectedContractId(ct.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-teal-50/80 border-teal-400 shadow-xs'
                          : 'bg-slate-50 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${catBadge}`}>
                          {catLabel}
                        </span>
                        {ct.isDefault && (
                          <span className="text-[10px] font-bold text-slate-400">Default</span>
                        )}
                      </div>
                      <div className="font-bold text-xs text-slate-900">{ct.name}</div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {ct.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 8 cols: Contract Editor & Live Preview */}
          {selectedContract && (
            <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={selectedContract.name}
                    onChange={(e) => handleUpdateSelectedContract({ name: e.target.value })}
                    className="w-full text-lg font-extrabold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-teal-500 focus:outline-hidden pb-0.5"
                  />
                  <input
                    type="text"
                    value={selectedContract.description}
                    onChange={(e) => handleUpdateSelectedContract({ description: e.target.value })}
                    className="w-full text-xs text-slate-500 bg-transparent mt-1 focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowContractPreview(!showContractPreview)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      showContractPreview
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showContractPreview ? 'Back to Editor' : 'Live Preview'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDuplicateContract}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>

                  {!selectedContract.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleDeleteContract(selectedContract.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                      title="Delete template"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Category + Management Fee Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Contract Type</label>
                  <select
                    value={selectedContract.category}
                    onChange={(e) =>
                      handleUpdateSelectedContract({
                        category: e.target.value as ContractCategory,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
                  >
                    <option value="owner_management">Owner Property Management</option>
                    <option value="guest_rental">Guest Short-Term Rental</option>
                    <option value="vendor_agreement">Cleaner / Maintenance Vendor SLA</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    Preview Management Fee (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={40}
                    value={managementFeePct}
                    onChange={(e) => setManagementFeePct(Number(e.target.value) || 15)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
                  />
                </div>

                <div className="flex items-end">
                  {googleToken ? (
                    <button
                      type="button"
                      onClick={handleExportContractToGoogleDoc}
                      className="w-full py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Export to Google Docs</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Sign in to Export Docs</span>
                    </button>
                  )}
                </div>
              </div>

              {!showContractPreview ? (
                <>
                  {/* Clickable Merge Variables */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Click to Insert Merge Variable:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CONTRACT_VARIABLES.map((token) => (
                        <button
                          key={token}
                          type="button"
                          onClick={() =>
                            handleUpdateSelectedContract({
                              bodyTemplate: `${selectedContract.bodyTemplate} ${token}`,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-teal-100 hover:text-teal-900 text-slate-700 font-mono text-[11px] transition-colors"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Body Editor */}
                  <textarea
                    rows={16}
                    value={selectedContract.bodyTemplate}
                    onChange={(e) =>
                      handleUpdateSelectedContract({ bodyTemplate: e.target.value })
                    }
                    className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800 leading-relaxed focus:bg-white focus:outline-teal-500"
                  />

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>
                      Changes save automatically to your OC Rental Pro template library.
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <Check className="w-3.5 h-3.5" /> Auto-Saved
                    </span>
                  </div>
                </>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                        Rendered Live Preview · {previewProperty?.name}
                      </span>
                      <h4 className="font-extrabold text-sm text-slate-900">
                        {selectedContract.name}
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Owner: {previewProperty?.ownerName}
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed bg-white p-5 rounded-xl border border-slate-200 max-h-[480px] overflow-y-auto">
                    {renderWithVars(selectedContract.bodyTemplate, sampleVars)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: COMMUNICATION TEMPLATES (OWNER / GUEST / STAFF)        */}
      {/* ================================================================= */}
      {studioTab === 'comms' && (
        <div className="space-y-5">
          {/* Dual Booking Confirmation Banner */}
          <div className="bg-gradient-to-r from-slate-900 to-teal-900 text-white rounded-3xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                <Sparkles className="w-3.5 h-3.5" />
                Automated Multi-Audience Dispatch
              </div>
              <h3 className="text-base font-extrabold">
                Separate Templates Automatically Sent on Every Confirmed Booking
              </h3>
              <p className="text-xs text-slate-300 max-w-2xl">
                When a guest confirms a reservation, OC Rental Pro automatically dispatches the{' '}
                <strong className="text-sky-300">Guest Booking Confirmation</strong> (welcome, door code & rental contract) AND the separate{' '}
                <strong className="text-amber-300">Owner Booking Notification</strong> (stay dates, net 85% payout & turnover notice), while queuing cleaner & maintenance staff templates.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenNewMessageTemplate}
              className="px-4 py-2.5 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Template</span>
            </button>
          </div>

          {/* Audience Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAudienceFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                audienceFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Audiences ({messageTemplates.length})
            </button>
            {(['guest', 'owner', 'cleaner', 'maintenance', 'vendor'] as CommunicationAudience[]).map(
              (aud) => {
                const count = messageTemplates.filter((t) => t.audience === aud).length;
                const active = audienceFilter === aud;
                return (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => setAudienceFilter(aud)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {AUDIENCE_META[aud].icon}
                    <span>
                      {AUDIENCE_META[aud].label} ({count})
                    </span>
                  </button>
                );
              }
            )}
          </div>

          {/* Templates Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredTemplates.map((tmpl) => {
              const meta = AUDIENCE_META[tmpl.audience] || AUDIENCE_META.guest;
              return (
                <div
                  key={tmpl.id}
                  className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                        >
                          {meta.icon}
                          {meta.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {tmpl.channel}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400">
                          {tmpl.lastDispatchedCount} sent
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleMessageEnabled(tmpl.id)}
                          className={`w-10 h-5 rounded-full transition-colors relative ${
                            tmpl.isEnabled ? 'bg-teal-600' : 'bg-slate-300'
                          }`}
                          title={tmpl.isEnabled ? 'Enabled' : 'Disabled'}
                        >
                          <span
                            className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-all ${
                              tmpl.isEnabled ? 'right-0.5' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900">{tmpl.title}</h4>
                      <p className="text-[11px] text-teal-700 font-semibold flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" /> {tmpl.timing}
                      </p>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-700">
                      <div className="text-[10px] font-bold uppercase text-slate-400 mb-1 truncate">
                        Subject: {tmpl.subject}
                      </div>
                      <p className="line-clamp-3 whitespace-pre-wrap font-mono text-[11px]">
                        {tmpl.bodyTemplate}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400">
                      trigger: {tmpl.trigger}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewMessageTemplate(tmpl)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingTemplate(false);
                          setEditingTemplate({ ...tmpl });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {!tmpl.isSystem && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessageTemplate(tmpl.id)}
                          className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                          title="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: LIVE AUTOMATED DISPATCH LOG                            */}
      {/* ================================================================= */}
      {studioTab === 'logs' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Automated Communication Dispatch Log
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Every confirmed booking automatically logs both the Guest Confirmation and separate Owner Booking Notification here, along with cleaner/maintenance assignment dispatches.
            </p>
          </div>

          {dispatchLogs.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
              No automated dispatches recorded in this session yet. Confirm a booking or assign a cleaner/maintenance tech to see distinct rendered messages appear here live.
            </div>
          ) : (
            <div className="space-y-3">
              {dispatchLogs.map((entry) => {
                const meta = AUDIENCE_META[entry.audience] || AUDIENCE_META.guest;
                return (
                  <div
                    key={entry.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                        >
                          {meta.icon}
                          {meta.label}
                        </span>
                        <span className="font-bold text-xs text-slate-900">
                          {entry.templateTitle}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(entry.sentAt).toLocaleString()} · {entry.channel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>To:</strong> {entry.recipientName} ({entry.recipientEmail}) ·{' '}
                      <strong>Subject:</strong> {entry.subject}
                    </div>
                    <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200 whitespace-pre-wrap">
                      {entry.bodyPreview}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Edit / Create Communication Template */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveMessageTemplate}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-base text-slate-900">
                {isCreatingTemplate ? 'Create Communication Template' : 'Edit Communication Template'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Template Name</label>
                <input
                  type="text"
                  required
                  value={editingTemplate.title}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, title: e.target.value })
                  }
                  placeholder="e.g., Owner Monthly Payout & Calendar Summary"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-teal-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Audience</label>
                <select
                  value={editingTemplate.audience}
                  onChange={(e) =>
                    setEditingTemplate({
                      ...editingTemplate,
                      audience: e.target.value as CommunicationAudience,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="guest">Guest</option>
                  <option value="owner">Property Owner</option>
                  <option value="cleaner">Cleaner</option>
                  <option value="maintenance">Maintenance Tech</option>
                  <option value="vendor">Vendor / Partner</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Delivery Channel</label>
                <select
                  value={editingTemplate.channel}
                  onChange={(e) =>
                    setEditingTemplate({
                      ...editingTemplate,
                      channel: e.target.value as AutomatedMessageTemplate['channel'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="Email">Email</option>
                  <option value="SMS & Email">SMS & Email</option>
                  <option value="SMS">SMS</option>
                  <option value="In-App & Email">In-App & Email</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Trigger / Timing</label>
                <input
                  type="text"
                  required
                  value={editingTemplate.timing}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, timing: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Email / Alert Subject</label>
                <input
                  type="text"
                  required
                  value={editingTemplate.subject}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, subject: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500">Insert Merge Variables:</span>
              <div className="flex flex-wrap gap-1">
                {MESSAGE_VARIABLES.map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() =>
                      setEditingTemplate({
                        ...editingTemplate,
                        bodyTemplate: `${editingTemplate.bodyTemplate} ${token}`,
                      })
                    }
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-teal-100 text-slate-700 font-mono text-[10px]"
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={7}
              required
              value={editingTemplate.bodyTemplate}
              onChange={(e) =>
                setEditingTemplate({ ...editingTemplate, bodyTemplate: e.target.value })
              }
              className="w-full p-3 rounded-2xl border border-slate-300 font-mono text-xs leading-relaxed focus:outline-teal-500"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Template</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Live Preview Communication Template */}
      {previewMessageTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    AUDIENCE_META[previewMessageTemplate.audience].badgeClass
                  }`}
                >
                  {AUDIENCE_META[previewMessageTemplate.audience].label} Template Preview
                </span>
                <h4 className="font-extrabold text-sm text-slate-900 mt-1">
                  {previewMessageTemplate.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMessageTemplate(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
              <div className="space-y-1 border-b border-slate-200 pb-2">
                <div>
                  <span className="text-slate-400">Channel:</span>{' '}
                  <strong className="text-slate-800">{previewMessageTemplate.channel}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Subject:</span>{' '}
                  <strong className="text-slate-900">
                    {renderWithVars(previewMessageTemplate.subject, sampleVars)}
                  </strong>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 whitespace-pre-wrap text-slate-800 leading-relaxed">
                {renderWithVars(previewMessageTemplate.bodyTemplate, sampleVars)}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewMessageTemplate(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
