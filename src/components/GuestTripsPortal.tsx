import React, { useState } from 'react';
import { 
  Key, 
  Wifi, 
  MapPin, 
  Calendar, 
  CheckCircle2, 
  Copy, 
  Check, 
  PhoneCall, 
  MessageSquare, 
  Compass, 
  Car, 
  Sparkles, 
  FileText, 
  Sun,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { Booking, UserProfile, Property } from '../types';

interface GuestTripsPortalProps {
  currentUser: UserProfile;
  bookings: Booking[];
  properties: Property[];
  onSelectProperty: (property: Property) => void;
  onOpenAIConcierge: () => void;
}

export const GuestTripsPortal: React.FC<GuestTripsPortalProps> = ({
  currentUser,
  bookings,
  properties,
  onSelectProperty,
  onOpenAIConcierge,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedWifi, setCopiedWifi] = useState(false);

  // Filter bookings for this guest
  const guestBookings = bookings.filter(b => b.guestId === currentUser.id || b.guestEmail === currentUser.email);
  const activeBooking = guestBookings[0] || bookings[0];

  const matchedProperty = properties.find(p => p.id === activeBooking?.propertyId);

  const handleCopy = (text: string, type: 'code' | 'wifi') => {
    navigator.clipboard.writeText(text);
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedWifi(true);
      setTimeout(() => setCopiedWifi(false), 2000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Key className="w-3.5 h-3.5 text-teal-600" />
            Guest Trip Portal · {currentUser.name}
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            My Ocean City Vacation & Keyless Pass
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Access your smart lock digital door code, Wi-Fi credentials, parking instructions, and 24/7 on-site support.
          </p>
        </div>

        <button
          onClick={onOpenAIConcierge}
          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-sky-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-teal-600/20 flex items-center gap-2 hover:from-teal-700 hover:to-sky-700 transition-all active:scale-95"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Ask AI Beach Concierge</span>
        </button>
      </div>

      {activeBooking ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 cols: Active Stay Hero Pass */}
          <div className="lg:col-span-7 space-y-6">
            {/* Digital Smart Pass Card */}
            <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800 relative overflow-hidden space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <span className="text-xs font-bold tracking-wider text-emerald-400 uppercase">
                    Keyless Smart Lock Active
                  </span>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  Booking #{activeBooking.id}
                </span>
              </div>

              <div>
                <span className="text-xs font-bold text-teal-300 uppercase tracking-widest block">
                  {activeBooking.propertyNeighborhood}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {activeBooking.propertyName}
                </h2>
                <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-teal-400" />
                  {activeBooking.checkInDate} (Check-in 4:00 PM) → {activeBooking.checkOutDate} (Check-out 10:00 AM)
                </p>
              </div>

              {/* Smart Key & Wi-Fi Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Door Code */}
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex flex-col justify-between">
                  <div>
                    <span className="text-xs text-teal-300 font-semibold block mb-1">
                      Keypad Access Code
                    </span>
                    <div className="text-3xl font-black tracking-widest text-white">
                      {activeBooking.doorCode}
                    </div>
                    <p className="text-[10px] text-slate-300 mt-1">
                      Enter code followed by # on the front deadbolt.
                    </p>
                  </div>

                  <button
                    onClick={() => handleCopy(activeBooking.doorCode, 'code')}
                    className="mt-4 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied to Clipboard!' : 'Copy Door Code'}</span>
                  </button>
                </div>

                {/* Wi-Fi Info */}
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex flex-col justify-between">
                  <div>
                    <span className="text-xs text-teal-300 font-semibold block mb-1">
                      High-Speed Wi-Fi
                    </span>
                    <div className="text-xs font-bold text-white truncate">
                      {activeBooking.wifiNetwork}
                    </div>
                    <div className="text-xs text-slate-300 font-mono mt-1">
                      Pass: {activeBooking.wifiPassword}
                    </div>
                  </div>

                  <button
                    onClick={() => handleCopy(activeBooking.wifiPassword, 'wifi')}
                    className="mt-4 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {copiedWifi ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedWifi ? 'Password Copied!' : 'Copy Wi-Fi Password'}</span>
                  </button>
                </div>
              </div>

              {/* Parking details */}
              <div className="pt-2 border-t border-white/10 text-xs text-slate-300 flex items-start gap-2">
                <Car className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold text-white block">Assigned Parking & Permits:</span>
                  <span>{activeBooking.parkingSpotNumber}</span>
                </div>
              </div>
            </div>

            {/* Check-Out Departure Checklist */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                Departure Checklist (Check-Out 10:00 AM)
              </h3>
              <p className="text-xs text-slate-500">
                To help our housekeeping turnover crew prepare the home for incoming families:
              </p>
              <div className="space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>Start the dishwasher cycle with provided detergent pod.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>Place bagged trash in the floor chute or outside receptacles.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>Leave thermostat set to 72°F and press the lock icon on the keypad upon exit.</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Local Ocean City Recommendations & 24/7 Host Hotline */}
          <div className="lg:col-span-5 space-y-6">
            {/* 24/7 Local Host Assistance */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                  <PhoneCall className="w-6 h-6 text-teal-700" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">24/7 Ocean City Guest Team</h3>
                  <p className="text-xs text-slate-500">Our local property managers are on call right here in OC.</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Daytime Office:</span>
                  <span className="font-bold text-slate-900">(410) 555-7700</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Emergency Maintenance:</span>
                  <span className="font-bold text-teal-700">(410) 555-7799</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Office Location:</span>
                  <span className="font-medium text-slate-700">6701 Coastal Hwy, Ocean City, MD</span>
                </div>
              </div>

              <button
                onClick={() => alert('Dialing OC Rental Pro Concierge Team at (410) 555-7700...')}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Call Local Guest Services</span>
              </button>
            </div>

            {/* Ocean City Insider Guide */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Compass className="w-4 h-4 text-teal-600" />
                Local Ocean City Insider Highlights
              </h3>
              
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-900">Boardwalk Bike Rentals</h4>
                  <p className="text-slate-500 mt-0.5">
                    Bicycles and surreys are permitted on the boardwalk daily until 11:00 AM (Memorial Day through Labor Day).
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-900">Seafood & Orange Crushes</h4>
                  <p className="text-slate-500 mt-0.5">
                    Head to Harborside Bar & Grill in West OC (birthplace of the Orange Crush) or Crab Alley for steamed blue crabs.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-900">Assateague Wild Ponies</h4>
                  <p className="text-slate-500 mt-0.5">
                    Just 15 minutes south: National Seashore pristine beaches, wild horses roaming the dunes, and nature boardwalks.
                  </p>
                </div>
              </div>

              {matchedProperty && (
                <button
                  onClick={() => onSelectProperty(matchedProperty)}
                  className="w-full py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs transition-colors"
                >
                  View Full Property Listing & Amenities
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">No Active Trips Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Ready for your Ocean City beach getaway? Explore our beachfront condos and bayfront villas to reserve your stay.
          </p>
        </div>
      )}
    </div>
  );
};
