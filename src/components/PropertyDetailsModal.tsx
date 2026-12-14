import React, { useState } from 'react';
import { 
  X, 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  Calendar, 
  ShieldCheck, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Key, 
  Wifi, 
  Car, 
  Waves, 
  Coffee, 
  Wind, 
  Flame, 
  ChevronRight,
  Maximize2,
  Heart,
  Share2,
  Lock
} from 'lucide-react';
import { Property } from '../types';
import { HighQualityGalleryModal } from './HighQualityGalleryModal';

interface PropertyDetailsModalProps {
  property: Property;
  onClose: () => void;
  onProceedToCheckout: (property: Property, bookingDetails: {
    checkIn: string;
    checkOut: string;
    nights: number;
    guests: number;
    totalAmount: number;
    basePrice: number;
    cleaningFee: number;
    damageProtection: number;
    taxes: number;
  }) => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

export const PropertyDetailsModal: React.FC<PropertyDetailsModalProps> = ({
  property,
  onClose,
  onProceedToCheckout,
  isFavorite,
  onToggleFavorite,
}) => {
  const [showFullGallery, setShowFullGallery] = useState(false);
  const [galleryInitialIndex, setGalleryInitialIndex] = useState(0);

  // Booking calculator state
  const [checkIn, setCheckIn] = useState('2026-11-05');
  const [checkOut, setCheckOut] = useState('2026-11-08');
  const [guests, setGuests] = useState(4);

  // Calculate nights
  const dIn = new Date(checkIn);
  const dOut = new Date(checkOut);
  const timeDiff = dOut.getTime() - dIn.getTime();
  const calculatedNights = Math.max(1, Math.round(timeDiff / (1000 * 3600 * 24)) || 3);

  // Pricing math
  const basePrice = property.pricePerNight * calculatedNights;
  const cleaningFee = property.cleaningFee;
  const damageProtection = property.damageWaiverFee;
  // Maryland 6% sales tax + Worcester County 5% room tax = 11% on lodging
  const subtotal = basePrice + cleaningFee + damageProtection;
  const taxes = Number((subtotal * 0.11).toFixed(2));
  const totalAmount = Number((subtotal + taxes).toFixed(2));

  const handleBookNow = () => {
    onProceedToCheckout(property, {
      checkIn,
      checkOut,
      nights: calculatedNights,
      guests,
      basePrice,
      cleaningFee,
      damageProtection,
      taxes,
      totalAmount,
    });
  };

  const openGalleryAt = (index: number) => {
    setGalleryInitialIndex(index);
    setShowFullGallery(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-sm flex justify-center p-2 sm:p-4 lg:p-6 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-6xl w-full my-auto overflow-hidden shadow-2xl border border-slate-200 relative flex flex-col max-h-[95vh]">
        {/* Top Floating Bar */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white/90 backdrop-blur-md sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">
              {property.neighborhood}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-xs font-medium text-slate-500">{property.type}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onToggleFavorite(property.id)}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
              title="Save property"
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-8">
          {/* Header Title & Rating */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {property.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs sm:text-sm text-slate-600">
              <span className="flex items-center gap-1 font-bold text-slate-900">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                {property.rating.toFixed(2)}
              </span>
              <span>·</span>
              <span className="underline font-semibold cursor-pointer">
                {property.reviewCount} verified guest reviews
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-500">
                <MapPin className="w-4 h-4 text-teal-600" />
                {property.address}, Ocean City, MD {property.zip}
              </span>
              <span>·</span>
              <span className="font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                {property.proximityToBeach}
              </span>
            </div>
          </div>

          {/* High Quality Photo Showcase Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 sm:gap-3 rounded-2xl overflow-hidden relative">
            {/* Primary Main Photo */}
            <div 
              onClick={() => openGalleryAt(0)}
              className="md:col-span-2 md:row-span-2 aspect-4/3 md:aspect-auto md:h-[420px] relative cursor-pointer overflow-hidden group"
            >
              <img
                src={property.images[0]?.url}
                alt={property.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
            </div>

            {/* 3 Secondary Photos */}
            {property.images.slice(1, 5).map((img, idx) => (
              <div
                key={idx}
                onClick={() => openGalleryAt(idx + 1)}
                className="hidden md:block h-[204px] relative cursor-pointer overflow-hidden group"
              >
                <img
                  src={img.url}
                  alt={img.caption}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
              </div>
            ))}

            {/* View All Photos Trigger Button */}
            <button
              onClick={() => openGalleryAt(0)}
              className="absolute bottom-4 right-4 px-4 py-2.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 text-xs sm:text-sm font-bold shadow-lg backdrop-blur-md flex items-center gap-2 transition-transform hover:scale-105"
            >
              <Maximize2 className="w-4 h-4 text-teal-600" />
              <span>View All {property.images.length} High-Res Photos</span>
            </button>
          </div>

          {/* Main Content Layout: Left Details, Right Sticky Booking Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left 2 Columns: Description, Sleeping, Amenities, House Rules */}
            <div className="lg:col-span-2 space-y-8">
              {/* Hosted By & Specs */}
              <div className="pb-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Entire {property.type} · Managed by OC Rental Pro
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {property.bedrooms} bedrooms · {property.bathrooms} baths · Sleeps {property.sleeps} · {property.bedsSummary}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-black text-lg shadow-md shadow-teal-600/20">
                  OC
                </div>
              </div>

              {/* Key Highlights */}
              <div className="p-4 bg-teal-50/60 rounded-2xl border border-teal-100/80 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  Property Highlights & Perks
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  {property.highlights.map((h, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">About This Ocean City Residence</h3>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {property.description}
                </p>
              </div>

              {/* Sleeping Arrangements */}
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">Sleeping Arrangements</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                    <Bed className="w-5 h-5 text-teal-600 mb-2" />
                    <h4 className="text-sm font-bold text-slate-800">Master Suite</h4>
                    <p className="text-xs text-slate-500 mt-1">1 King Bed · Private Bath</p>
                  </div>
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                    <Bed className="w-5 h-5 text-teal-600 mb-2" />
                    <h4 className="text-sm font-bold text-slate-800">Guest Bedroom 2</h4>
                    <p className="text-xs text-slate-500 mt-1">1 Queen Bed · Ocean Breeze</p>
                  </div>
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                    <Bed className="w-5 h-5 text-teal-600 mb-2" />
                    <h4 className="text-sm font-bold text-slate-800">Additional Bunk / Living</h4>
                    <p className="text-xs text-slate-500 mt-1">Twin Bunks & Sleeper Sofa</p>
                  </div>
                </div>
              </div>

              {/* Amenities */}
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">What This Vacation Home Offers</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700">
                  {property.amenities.map((amenity) => (
                    <div key={amenity} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span className="font-medium">{amenity}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* House Rules & Check-In */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h3 className="text-base font-bold text-slate-900">House Rules & Check-In Policies</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
                  <div>
                    <span className="font-bold text-slate-800 block">Check-in:</span>
                    <span>After 4:00 PM (Keyless Digital Code)</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Check-out:</span>
                    <span>By 10:00 AM (Housekeeping turnover)</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Minimum Age:</span>
                    <span>{property.houseRules.minAge} years (Families & mature guests)</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 block">Pet Policy:</span>
                    <span>{property.houseRules.pets}</span>
                  </div>
                </div>
              </div>

              {/* Reviews Section */}
              <div className="pt-6 border-t border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                    {property.rating.toFixed(2)} · {property.reviewCount} Guest Reviews
                  </h3>
                </div>

                <div className="space-y-4">
                  {property.reviews.map((rev) => (
                    <div key={rev.id} className="p-4 rounded-2xl bg-slate-50/60 border border-slate-100">
                      <div className="flex items-center gap-3 mb-2">
                        <img
                          src={rev.avatar}
                          alt={rev.guestName}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <div className="text-xs font-bold text-slate-900">{rev.guestName}</div>
                          <div className="text-[11px] text-slate-400">{rev.guestCity} · {rev.date}</div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed italic">
                        "{rev.comment}"
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sticky Booking Box */}
            <div className="lg:col-span-1">
              <div className="sticky top-24 bg-white rounded-3xl border-2 border-teal-600/30 shadow-xl p-5 sm:p-6 space-y-5">
                <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-3xl font-black text-slate-900">${property.pricePerNight}</span>
                    <span className="text-xs font-semibold text-slate-500"> / night</span>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-xs font-bold text-slate-800 justify-end">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{property.rating.toFixed(2)}</span>
                    </div>
                    <span className="text-[10px] text-teal-600 font-semibold">Direct Booking Rate</span>
                  </div>
                </div>

                {/* Date & Guest Inputs */}
                <div className="rounded-2xl border border-slate-200 overflow-hidden text-xs">
                  <div className="grid grid-cols-2 divide-x divide-slate-200 bg-slate-50">
                    <div className="p-2.5">
                      <label className="block text-[10px] uppercase font-bold text-slate-400">Check-In</label>
                      <input
                        type="date"
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                        className="w-full bg-transparent font-semibold text-slate-800 focus:outline-hidden"
                      />
                    </div>
                    <div className="p-2.5">
                      <label className="block text-[10px] uppercase font-bold text-slate-400">Check-Out</label>
                      <input
                        type="date"
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="w-full bg-transparent font-semibold text-slate-800 focus:outline-hidden"
                      />
                    </div>
                  </div>
                  <div className="p-2.5 border-t border-slate-200 bg-slate-50">
                    <label className="block text-[10px] uppercase font-bold text-slate-400">Guests</label>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="w-full bg-transparent font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
                    >
                      {Array.from({ length: property.sleeps }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'} (Max {property.sleeps})</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Pricing Breakdown */}
                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>${property.pricePerNight} × {calculatedNights} nights</span>
                    <span className="font-semibold text-slate-800">${basePrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cleaning & Sanitization</span>
                    <span className="font-semibold text-slate-800">${cleaningFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Accidental Damage Waiver</span>
                    <span className="font-semibold text-slate-800">${damageProtection.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>MD & Worcester Lodging Taxes (11%)</span>
                    <span className="font-semibold text-slate-800">${taxes.toFixed(2)}</span>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex justify-between text-sm font-extrabold text-slate-900">
                    <span>Total Direct Rate</span>
                    <span className="text-teal-700 text-base">${totalAmount.toFixed(2)}</span>
                  </div>
                </div>

                {/* Instant Book CTA */}
                <button
                  onClick={handleBookNow}
                  className="w-full py-3.5 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm shadow-md shadow-teal-600/30 transition-all flex items-center justify-center gap-2 active:scale-98"
                >
                  <Lock className="w-4 h-4" />
                  <span>Reserve & Confirm Stay</span>
                </button>

                <p className="text-[11px] text-center text-slate-400">
                  You won't be charged until the final review step.
                </p>

                {/* Direct Guarantee Perks */}
                <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-600">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>0% OTA Booking Fees (Save up to 15%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>Keyless Smart Lock Access Delivered 3d Prior</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>24/7 Ocean City Local On-Site Support</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Gallery Modal */}
      {showFullGallery && (
        <HighQualityGalleryModal
          property={property}
          initialIndex={galleryInitialIndex}
          onClose={() => setShowFullGallery(false)}
        />
      )}
    </div>
  );
};
