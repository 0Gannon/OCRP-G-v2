import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  ShieldCheck, 
  CreditCard, 
  CheckCircle2, 
  Calendar, 
  MapPin, 
  Sparkles, 
  Key, 
  Wifi, 
  PhoneCall, 
  AlertCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { Property, Booking, UserProfile } from '../types';
import { processBookingPayment, sendAutomatedMessage } from '../services/api';

interface SecureCheckoutModalProps {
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
  currentUser: UserProfile;
  onClose: () => void;
  onBookingConfirmed: (newBooking: Booking) => void;
  onGoToTrips: () => void;
  hasGoogleWorkspace?: boolean;
  onRequestSyncBookingToCalendar?: (booking: Booking, property: Property) => void;
  onRunBookingWorkflow?: (
    booking: Booking,
    property: Property
  ) => Promise<{
    cleaningDueDate: string;
    assignedCleanerName?: string;
    listedForClaim?: boolean;
    ownerName: string;
  }>;
}

export const SecureCheckoutModal: React.FC<SecureCheckoutModalProps> = ({
  property,
  bookingDetails,
  currentUser,
  onClose,
  onBookingConfirmed,
  onGoToTrips,
  hasGoogleWorkspace = false,
  onRequestSyncBookingToCalendar,
  onRunBookingWorkflow,
}) => {
  const [guestName, setGuestName] = useState(currentUser.name || 'Sarah Jenkins');
  const [guestEmail, setGuestEmail] = useState(currentUser.email || 'sarah.jenkins@example.com');
  const [guestPhone, setGuestPhone] = useState(currentUser.phone || '+1 (410) 555-0142');

  const [paymentType, setPaymentType] = useState<'card' | 'apple_pay'>('card');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('08/28');
  const [cardCvc, setCardCvc] = useState('831');
  const [cardZip, setCardZip] = useState(property.zip || '21842');
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [workflowSummary, setWorkflowSummary] = useState<{
    cleaningDueDate: string;
    assignedCleanerName?: string;
    listedForClaim?: boolean;
    ownerName: string;
  } | null>(null);

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) return;

    setIsProcessing(true);

    try {
      const paymentRes = await processBookingPayment({
        propertyId: property.id,
        amount: bookingDetails.totalAmount,
        guestDetails: { name: guestName, email: guestEmail, phone: guestPhone },
        stayDetails: {
          checkIn: bookingDetails.checkIn,
          checkOut: bookingDetails.checkOut,
          guests: bookingDetails.guests,
          nights: bookingDetails.nights,
        },
        paymentMethod: {
          type: paymentType === 'apple_pay' ? 'Apple Pay (Verified)' : 'Visa •••• 4242 (Stripe)',
          last4: '4242',
        },
      });

      const newBooking: Booking = {
        id: paymentRes.bookingId || `OCRP-${Math.floor(100000 + Math.random() * 900000)}`,
        propertyId: property.id,
        propertyName: property.name,
        propertyImage: property.images[0]?.url,
        propertyNeighborhood: property.neighborhood,
        guestId: currentUser.id,
        guestName,
        guestEmail,
        guestPhone,
        checkInDate: bookingDetails.checkIn,
        checkOutDate: bookingDetails.checkOut,
        nights: bookingDetails.nights,
        guestsCount: bookingDetails.guests,
        basePrice: bookingDetails.basePrice,
        cleaningFee: bookingDetails.cleaningFee,
        damageProtection: bookingDetails.damageProtection,
        taxes: bookingDetails.taxes,
        totalAmount: bookingDetails.totalAmount,
        status: 'confirmed',
        doorCode: paymentRes.doorCode || `${Math.floor(1000 + Math.random() * 9000)}#`,
        wifiNetwork: property.checkInInstructions.wifiNetwork,
        wifiPassword: property.checkInInstructions.wifiPassword,
        parkingSpotNumber: property.checkInInstructions.parkingInstructions,
        paymentMethod: paymentType === 'apple_pay' ? 'Apple Pay (Instant Auth)' : 'Visa •••• 4242 (Stripe 256-bit)',
        transactionId: paymentRes.transactionId || `TXN_${Date.now()}_SECURE`,
        channel: 'Direct (OC Rental Pro)',
        createdAt: new Date().toISOString(),
      };

      // Also trigger simulated automated guest communication dispatch
      await sendAutomatedMessage({
        templateId: 'Instant Booking Confirmation',
        guestName,
        guestEmail,
        guestPhone,
        propertyName: property.name,
        checkInDate: bookingDetails.checkIn,
        doorCode: newBooking.doorCode,
      });

      if (onRunBookingWorkflow) {
        const wf = await onRunBookingWorkflow(newBooking, property);
        setWorkflowSummary(wf);
      }

      setConfirmedBooking(newBooking);
      onBookingConfirmed(newBooking);
    } catch (err) {
      console.error('Checkout error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-4xl w-full my-auto overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {confirmedBooking ? 'Reservation Confirmed!' : 'Secure 256-Bit SSL Checkout'}
              </h2>
              <p className="text-[11px] text-slate-500">
                OC Rental Pro Direct Booking Guarantee · Ocean City, MD
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-200/80 text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        {confirmedBooking ? (
          /* Success Screen */
          <div className="p-6 sm:p-10 text-center max-w-2xl mx-auto space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-md shadow-emerald-500/20">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-bold text-teal-700 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full">
                Confirmation #{confirmedBooking.id}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3">
                Pack Your Bags for Ocean City!
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                We've sent your instant booking confirmation and payment receipt to <strong>{guestEmail}</strong>.
              </p>
            </div>

            {/* Smart Keyless Pass Card */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-6 text-left shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h3 className="font-bold text-base text-white">{property.name}</h3>
                  <p className="text-xs text-teal-300">{property.neighborhood} · {property.address}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Check-In</span>
                  <span className="text-xs font-bold text-amber-300">{confirmedBooking.checkInDate} (4:00 PM)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 mb-1">
                    <Key className="w-3.5 h-3.5 text-teal-400" />
                    <span>Smart Lock Door Code</span>
                  </div>
                  <div className="text-2xl font-black tracking-widest text-white">
                    {confirmedBooking.doorCode}
                  </div>
                  <span className="text-[10px] text-slate-400">Activates on check-in day</span>
                </div>

                <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 mb-1">
                    <Wifi className="w-3.5 h-3.5 text-teal-400" />
                    <span>High-Speed Wi-Fi</span>
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {confirmedBooking.wifiNetwork}
                  </div>
                  <div className="text-xs text-slate-300 font-mono">
                    {confirmedBooking.wifiPassword}
                  </div>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-300 flex items-center justify-between">
                <span>Total Paid: <strong>${confirmedBooking.totalAmount.toFixed(2)}</strong></span>
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Automated SMS & Email Dispatched
                </span>
              </div>
            </div>

            {/* Automated Operations Workflow Summary */}
            {workflowSummary && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-left space-y-1.5 text-xs text-emerald-900">
                <div className="font-extrabold flex items-center gap-1.5 text-emerald-800">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Automated Booking & Operations Workflows Triggered</span>
                </div>
                <p>
                  ✓ <strong>Guest Confirmation</strong> & rental agreement sent to {guestEmail}
                </p>
                <p>
                  ✓ <strong>Separate Owner Notification</strong> dispatched to {workflowSummary.ownerName}
                </p>
                <p>
                  ✓ <strong>Checkout Cleaning Task</strong> auto-scheduled for{' '}
                  <strong>{workflowSummary.cleaningDueDate}</strong>{' '}
                  {workflowSummary.assignedCleanerName
                    ? `(auto-assigned to ${workflowSummary.assignedCleanerName})`
                    : workflowSummary.listedForClaim
                    ? '(listed on the Open Job Board for Active Cleaners to claim)'
                    : '(unassigned — sent to Property Manager to assign or list to claim)'}
                </p>
              </div>
            )}

            {/* Google Calendar Sync Option (explicit confirmation required) */}
            {onRequestSyncBookingToCalendar && (
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-2.5 text-xs text-sky-900">
                  <Calendar className="w-5 h-5 text-sky-600 shrink-0" />
                  <div>
                    <span className="font-bold block">Unit Google Calendar Sync</span>
                    <span className="text-sky-700">
                      {hasGoogleWorkspace
                        ? `Add this stay directly to "${property.name}" Google Calendar so the owner sees it immediately.`
                        : 'Sign in with Google from the top bar to sync bookings to the unit Google Calendar.'}
                    </span>
                  </div>
                </div>
                {hasGoogleWorkspace && (
                  <button
                    type="button"
                    onClick={() => onRequestSyncBookingToCalendar(confirmedBooking, property)}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shrink-0 transition-colors"
                  >
                    Sync to Unit Calendar
                  </button>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                onClick={() => {
                  onClose();
                  onGoToTrips();
                }}
                className="px-6 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span>View in My Trips Portal</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onClose}
                className="px-6 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors"
              >
                Back to Rentals
              </button>
            </div>
          </div>
        ) : (
          /* Checkout Form */
          <form onSubmit={handleProcessPayment} className="p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left 7 cols: Guest Information & Payment Details */}
            <div className="lg:col-span-7 space-y-6">
              {/* Guest Information */}
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider mb-3">
                  1. Guest Contact Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Full Legal Name</label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Email (for Confirmation & Door Codes)</label>
                    <input
                      type="email"
                      required
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mobile Phone (for Arrival SMS)</label>
                    <input
                      type="tel"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Methods */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    2. Payment Method
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Stripe Encrypted
                  </div>
                </div>

                {/* Tabs for Card vs Apple Pay */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <button
                    type="button"
                    onClick={() => setPaymentType('card')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                      paymentType === 'card'
                        ? 'border-teal-600 bg-teal-50 text-teal-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Credit / Debit Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentType('apple_pay')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                      paymentType === 'apple_pay'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span> Apple Pay / G Pay</span>
                  </button>
                </div>

                {paymentType === 'card' ? (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Card Number</label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-mono text-sm focus:outline-teal-500"
                        />
                        <div className="absolute right-3 top-2.5 flex items-center gap-1">
                          <span className="text-[10px] font-bold text-slate-400">VISA / MC</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Expiration</label>
                        <input
                          type="text"
                          required
                          placeholder="MM/YY"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-mono text-xs focus:outline-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">CVC Code</label>
                        <input
                          type="text"
                          required
                          placeholder="123"
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-mono text-xs focus:outline-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Billing ZIP</label>
                        <input
                          type="text"
                          required
                          value={cardZip}
                          onChange={(e) => setCardZip(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 font-mono text-xs focus:outline-teal-500"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 bg-slate-900 text-white rounded-2xl text-center space-y-2">
                    <p className="text-xs text-slate-300">
                      Click below to authorize with Touch ID / Face ID via Apple Pay or Google Pay.
                    </p>
                    <div className="text-xl font-bold">
                      Pay ${bookingDetails.totalAmount.toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              {/* Cancellation Policy & Agreement */}
              <div className="pt-2">
                <div className="p-3 bg-slate-100/70 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1 mb-3">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                    Flexible Cancellation Guarantee
                  </div>
                  <p>
                    Full 100% refund up to 14 days prior to check-in. Within 14 days, receive a 50% refund or free rebooking voucher.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    className="mt-0.5 rounded text-teal-600 focus:ring-teal-500 accent-teal-600"
                  />
                  <span>
                    I agree to the Ocean City house rules, no-smoking policy, quiet hours (10 PM - 8 AM), and rental agreement.
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={!agreedToTerms || isProcessing}
                className={`w-full py-4 px-6 rounded-2xl font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition-all ${
                  isProcessing
                    ? 'bg-slate-400 cursor-not-allowed text-white'
                    : 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/30 active:scale-98'
                }`}
              >
                {isProcessing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Authorizing Payment & Syncing Locks...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Authorize & Confirm Reservation · ${bookingDetails.totalAmount.toFixed(2)}</span>
                  </>
                )}
              </button>
            </div>

            {/* Right 5 cols: Stay Summary Card */}
            <div className="lg:col-span-5 bg-slate-50 p-5 sm:p-6 rounded-3xl border border-slate-200 space-y-4">
              <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                Reservation Summary
              </h3>

              {/* Mini Property Card */}
              <div className="flex gap-3">
                <img
                  src={property.images[0]?.url}
                  alt={property.name}
                  className="w-20 h-20 rounded-2xl object-cover shrink-0"
                />
                <div>
                  <span className="text-[10px] font-bold text-teal-700 uppercase">
                    {property.neighborhood}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 leading-tight">
                    {property.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {property.type} · {property.bedrooms} Beds
                  </p>
                </div>
              </div>

              {/* Stay Dates */}
              <div className="p-3 bg-white rounded-2xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Dates:</span>
                  <span className="font-bold text-slate-800">
                    {bookingDetails.checkIn} to {bookingDetails.checkOut}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Length of stay:</span>
                  <span className="font-bold text-slate-800">{bookingDetails.nights} nights</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guests:</span>
                  <span className="font-bold text-slate-800">{bookingDetails.guests} guests</span>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-200">
                <div className="flex justify-between">
                  <span>${property.pricePerNight} × {bookingDetails.nights} nights</span>
                  <span className="font-semibold text-slate-800">${bookingDetails.basePrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cleaning & Prep Fee</span>
                  <span className="font-semibold text-slate-800">${bookingDetails.cleaningFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Accidental Damage Waiver</span>
                  <span className="font-semibold text-slate-800">${bookingDetails.damageProtection.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>MD & Worcester Lodging Taxes (11%)</span>
                  <span className="font-semibold text-slate-800">${bookingDetails.taxes.toFixed(2)}</span>
                </div>
                <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Total Amount Due</span>
                  <span className="text-teal-700">${bookingDetails.totalAmount.toFixed(2)}</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>You saved ~$180 in booking platform fees by reserving direct with OC Rental Pro.</span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
