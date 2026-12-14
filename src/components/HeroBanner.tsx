import React, { useState } from 'react';
import { 
  Search, 
  MapPin, 
  Calendar, 
  Users, 
  Home, 
  Sparkles, 
  ShieldCheck, 
  Waves,
  SunMedium,
  CheckCircle2
} from 'lucide-react';
import { Neighborhood, PropertyType } from '../types';

interface HeroBannerProps {
  selectedNeighborhood: string;
  setSelectedNeighborhood: (val: string) => void;
  checkInDate: string;
  setCheckInDate: (val: string) => void;
  checkOutDate: string;
  setCheckOutDate: (val: string) => void;
  guestsCount: number;
  setGuestsCount: (val: number) => void;
  selectedPropertyType: string;
  setSelectedPropertyType: (val: string) => void;
  onSearch: () => void;
  onOpenAIConcierge: () => void;
  onToggleAmenity: (amenity: string) => void;
  selectedAmenities: string[];
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  selectedNeighborhood,
  setSelectedNeighborhood,
  checkInDate,
  setCheckInDate,
  checkOutDate,
  setCheckOutDate,
  guestsCount,
  setGuestsCount,
  selectedPropertyType,
  setSelectedPropertyType,
  onSearch,
  onOpenAIConcierge,
  onToggleAmenity,
  selectedAmenities,
}) => {
  const quickBadges = [
    { label: 'Direct Oceanfront', icon: '🌊' },
    { label: 'Pet Friendly', icon: '🐾' },
    { label: 'Private Boat Slip', icon: '⚓' },
    { label: 'Private Hot Tub', icon: '♨️' },
    { label: 'Outdoor Pool', icon: '🏊' },
    { label: 'EV Charger', icon: '⚡' },
  ];

  return (
    <div className="relative bg-slate-900 text-white overflow-hidden">
      {/* Background Hero Image with Oceanic Depth Overlay */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=2000&auto=format&fit=crop&q=85"
          alt="Ocean City Maryland Coastal Beach"
          className="w-full h-full object-cover object-center scale-105 transform filter brightness-[0.42] contrast-[1.05]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-slate-900/60" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-20 sm:pb-24">
        {/* Top Tagline Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/20 border border-teal-400/40 backdrop-blur-md text-teal-300 text-xs font-semibold uppercase tracking-wider mb-6 animate-in fade-in slide-in-from-bottom-2">
          <Waves className="w-4 h-4 text-teal-300" />
          <span>Ocean City, MD & Coastal Delmarva Vacation Rentals</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight max-w-4xl leading-[1.15] text-white">
          Unforgettable Beach Stays. <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-sky-200 to-amber-200">
            Directly Managed in Ocean City.
          </span>
        </h1>

        <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-2xl font-normal leading-relaxed">
          Book handpicked oceanfront condos, boardwalk penthouses, and private bayfront retreats with 0% OTA fees, 24/7 keyless smart lock entry, and dedicated local property managers.
        </p>

        {/* Floating Search Filter Bar */}
        <div className="mt-8 bg-white rounded-3xl p-3 sm:p-4 text-slate-800 shadow-2xl shadow-black/40 border border-slate-100/90 max-w-5xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {/* Neighborhood / Area */}
            <div className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl transition-colors border border-slate-200/60">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                Neighborhood
              </label>
              <select
                value={selectedNeighborhood}
                onChange={(e) => setSelectedNeighborhood(e.target.value)}
                className="w-full bg-transparent font-semibold text-sm text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value="All">All OC Neighborhoods</option>
                <option value="Downtown Boardwalk">Downtown & Boardwalk (1st-27th)</option>
                <option value="Midtown Ocean City">Midtown OC (28th-90th)</option>
                <option value="North Ocean City">North OC (91st-146th)</option>
                <option value="West Ocean City">West Ocean City / Marina</option>
                <option value="Ocean Pines">Ocean Pines (Wooded / Golf)</option>
                <option value="Fenwick Island">Fenwick Island Border</option>
              </select>
            </div>

            {/* Check-In / Check-Out */}
            <div className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl transition-colors border border-slate-200/60">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                Dates
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-1/2 bg-transparent text-xs sm:text-sm font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
                  title="Check-in Date"
                />
                <span className="text-slate-400 text-xs">→</span>
                <input
                  type="date"
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className="w-1/2 bg-transparent text-xs sm:text-sm font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
                  title="Check-out Date"
                />
              </div>
            </div>

            {/* Guests & Beds */}
            <div className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl transition-colors border border-slate-200/60">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                <Users className="w-3.5 h-3.5 text-teal-600" />
                Guests
              </label>
              <select
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
                className="w-full bg-transparent font-semibold text-sm text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value={1}>1 Guest</option>
                <option value={2}>2 Guests (Couples / Singles)</option>
                <option value={4}>4 Guests (Small Family)</option>
                <option value={6}>6 Guests (Family Group)</option>
                <option value={8}>8+ Guests (Large Family / Group)</option>
                <option value={10}>10+ Guests (Full Compound)</option>
              </select>
            </div>

            {/* Search Button + AI Concierge Quick Trigger */}
            <div className="flex items-center gap-2">
              <button
                onClick={onSearch}
                className="flex-1 h-full py-3.5 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-600/30 transition-all flex items-center justify-center gap-2 active:scale-98"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>

              <button
                onClick={onOpenAIConcierge}
                className="h-full py-3 px-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs border border-slate-800 transition-all flex flex-col items-center justify-center gap-0.5 active:scale-98"
                title="Ask Salty Sandy AI to plan your vacation"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span className="text-[10px] tracking-tight">AI Assist</span>
              </button>
            </div>
          </div>

          {/* Quick Filter Pill Badges */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-slate-400 font-medium shrink-0 text-[11px]">Popular:</span>
            {quickBadges.map((b) => {
              const isSelected = selectedAmenities.includes(b.label);
              return (
                <button
                  key={b.label}
                  onClick={() => onToggleAmenity(b.label)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all shrink-0 ${
                    isSelected
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{b.icon}</span>
                  <span>{b.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Trust Badges */}
        <div className="mt-6 flex flex-wrap items-center gap-6 text-xs text-slate-300 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
            <span>Zero Booking Fees vs. Airbnb/VRBO</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <span>Real-time Calendar Sync Guarantee</span>
          </div>
          <div className="flex items-center gap-2">
            <SunMedium className="w-4 h-4 text-amber-300" />
            <span>Local Ocean City On-Site Team 24/7</span>
          </div>
        </div>
      </div>
    </div>
  );
};
