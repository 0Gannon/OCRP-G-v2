import React from 'react';
import { Compass, PhoneCall, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { AppTab } from '../types';

interface FooterProps {
  onOpenAIConcierge: () => void;
  onSelectTab: (tab: AppTab) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenAIConcierge, onSelectTab }) => {
  return (
    <footer className="bg-slate-950 text-slate-400 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Col */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-teal-500 flex items-center justify-center text-white shadow-md">
                <Compass className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-extrabold text-white">OC Rental</span>
                <span className="text-xl font-black text-teal-400">PRO</span>
              </div>
            </div>

            <p className="text-slate-400 text-xs leading-relaxed max-w-md">
              Ocean City, Maryland’s premier vacation rental property management firm. We combine hotel-standard housekeeping, 24/7 keyless digital entry, anti-double-booking channel synchronization, and local on-site guest care.
            </p>

            <div className="space-y-1.5 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal-400" />
                <span>6701 Coastal Highway, Ocean City, MD 21842</span>
              </div>
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-teal-400" />
                <span>Guest Services & Reservations: (410) 555-7700</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-400" />
                <span>reservations@ocrentalpro.com</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-xs uppercase tracking-wider">
              Explore & Portals
            </h4>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => onSelectTab('rentals')}
                  className="hover:text-teal-300 transition-colors"
                >
                  Vacation Rentals Catalog
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectTab('guide')}
                  className="hover:text-teal-300 transition-colors"
                >
                  Ocean City Local Beach Guide
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectTab('owner')}
                  className="hover:text-teal-300 transition-colors"
                >
                  Property Homeowner Portal
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectTab('dashboard')}
                  className="hover:text-teal-300 transition-colors"
                >
                  Manager Operations Dashboard
                </button>
              </li>
              <li>
                <button
                  onClick={onOpenAIConcierge}
                  className="hover:text-teal-300 transition-colors text-teal-400 font-semibold"
                >
                  Salty Sandy AI Concierge
                </button>
              </li>
            </ul>
          </div>

          {/* Coastal Communities */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-xs uppercase tracking-wider">
              Coastal Communities
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>Downtown Ocean City & Boardwalk (1st-27th St)</li>
              <li>Midtown Ocean City (28th-90th St)</li>
              <li>North Ocean City (91st-146th St)</li>
              <li>West Ocean City & Harbor Marinas</li>
              <li>Ocean Pines & Fenwick Island Border</li>
            </ul>

            <div className="pt-2 text-[11px] text-slate-500">
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Direct Booking Guarantee (0% OTA Fees)
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="mt-12 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            © {new Date().getFullYear()} OC Rental Pro LLC. All rights reserved. Ocean City, Maryland.
          </div>
          <div className="flex items-center gap-4">
            <span>Maryland Hotel & Rental License #MD-OC-8891</span>
            <span>·</span>
            <span>Privacy Policy</span>
            <span>·</span>
            <span>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
