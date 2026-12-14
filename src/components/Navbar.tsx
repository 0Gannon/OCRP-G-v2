import React, { useState } from 'react';
import { 
  Compass, 
  Sparkles, 
  Heart, 
  Menu, 
  X, 
  ChevronDown, 
  ShieldCheck, 
  PhoneCall,
  CheckCircle2,
  LogOut,
  Wrench,
  ClipboardCheck,
} from 'lucide-react';
import { AppTab, UserProfile } from '../types';
import { MOCK_USERS } from '../data/mockData';
import { GoogleSignInButton } from './GoogleSignInButton';

interface NavbarProps {
  currentUser: UserProfile;
  onSelectUser: (user: UserProfile) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  onOpenAIConcierge: () => void;
  favoriteIds: string[];
  onOpenFavorites: () => void;
  googleUserEmail: string | null;
  isSigningInGoogle: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  pendingManagerAssignCount?: number;
  staffUnreadCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  onSelectUser,
  activeTab,
  setActiveTab,
  onOpenAIConcierge,
  favoriteIds,
  onOpenFavorites,
  googleUserEmail,
  isSigningInGoogle,
  onGoogleSignIn,
  onGoogleSignOut,
  pendingManagerAssignCount = 0,
  staffUnreadCount = 0,
}) => {
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryUsers = MOCK_USERS.filter(
    (u) => u.role === 'guest' || u.role === 'owner' || u.role === 'manager'
  );
  const fieldStaffUsers = MOCK_USERS.filter(
    (u) => u.role === 'cleaner' || u.role === 'maintenance'
  );

  const handleSelectAccount = (user: UserProfile) => {
    onSelectUser(user);
    setShowRoleDropdown(false);
    if (user.role === 'manager') setActiveTab('dashboard');
    else if (user.role === 'owner') setActiveTab('owner');
    else if (user.role === 'cleaner' || user.role === 'maintenance') setActiveTab('staff');
    else setActiveTab('rentals');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      {/* Top Banner Notice */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Ocean City & Coastal Delmarva Vacation Rentals · Direct Booking Guarantee (0% Service Fees)</span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-slate-400">
            <span className="flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5 text-teal-400" />
              Local OC Support: (410) 555-7700
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-300">24/7 Keyless Smart Lock Access</span>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <div 
            onClick={() => setActiveTab('rentals')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-sky-700 via-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform">
              <Compass className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900">OC Rental</span>
                <span className="text-2xl font-black text-teal-600 tracking-tight">PRO</span>
              </div>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 -mt-0.5">
                Ocean City, MD · Vacation Residences
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            <button
              onClick={() => setActiveTab('rentals')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'rentals'
                  ? 'bg-slate-100 text-teal-800 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Browse Rentals
            </button>

            {currentUser.role === 'guest' && (
              <button
                onClick={() => setActiveTab('trips')}
                className={`relative px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === 'trips'
                    ? 'bg-slate-100 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                My Trips
                <span className="ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-bold bg-teal-100 text-teal-800 rounded-full">
                  Active
                </span>
              </button>
            )}

            {currentUser.role === 'owner' && (
              <button
                onClick={() => setActiveTab('owner')}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === 'owner'
                    ? 'bg-slate-100 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Owner Portal
              </button>
            )}

            {currentUser.role === 'manager' && (
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'dashboard'
                    ? 'bg-slate-100 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span>Manager Dashboard</span>
                {pendingManagerAssignCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-amber-500 text-white">
                    {pendingManagerAssignCount}
                  </span>
                )}
              </button>
            )}

            {(currentUser.role === 'cleaner' || currentUser.role === 'maintenance') && (
              <button
                onClick={() => setActiveTab('staff')}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  activeTab === 'staff'
                    ? 'bg-slate-100 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {currentUser.role === 'cleaner' ? (
                  <ClipboardCheck className="w-4 h-4 text-teal-600" />
                ) : (
                  <Wrench className="w-4 h-4 text-indigo-600" />
                )}
                <span>
                  {currentUser.role === 'cleaner' ? 'Cleaner Portal' : 'Maintenance Portal'}
                </span>
                {staffUnreadCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-rose-500 text-white">
                    {staffUnreadCount}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => setActiveTab('guide')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'guide'
                  ? 'bg-slate-100 text-teal-800 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Ocean City Guide
            </button>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Google Workspace Auth Control */}
            <div className="hidden md:flex items-center">
              {googleUserEmail ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-emerald-900 max-w-[140px] truncate" title={googleUserEmail}>
                    {googleUserEmail}
                  </span>
                  <button
                    type="button"
                    onClick={onGoogleSignOut}
                    className="p-0.5 rounded-full hover:bg-emerald-200/60 text-emerald-700 transition-colors"
                    title="Disconnect Google Workspace"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  isLoading={isSigningInGoogle}
                  label="Sign in with Google"
                  compact
                />
              )}
            </div>

            {/* AI Concierge Button */}
            <button
              onClick={onOpenAIConcierge}
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-white text-xs sm:text-sm font-semibold shadow-sm hover:from-teal-700 hover:to-sky-700 hover:shadow-md transition-all active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
              <span className="hidden sm:inline">OC Beach Concierge</span>
              <span className="sm:hidden">AI</span>
            </button>

            {/* Favorites Icon */}
            <button
              onClick={onOpenFavorites}
              className="relative p-2.5 rounded-xl text-slate-600 hover:text-rose-500 hover:bg-slate-100 transition-colors"
              title="Saved Properties"
            >
              <Heart className={`w-5 h-5 ${favoriteIds.length > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
              {favoriteIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {favoriteIds.length}
                </span>
              )}
            </button>

            {/* Role Switcher / User Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                className="flex items-center gap-2 p-1.5 pr-3 rounded-full border border-slate-200 hover:border-slate-300 bg-white shadow-2xs hover:shadow-xs transition-all"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full object-cover border border-teal-500/30"
                />
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold text-slate-800 leading-tight">
                    {currentUser.name.split(' ')[0]}
                  </div>
                  <div className="text-[10px] font-medium text-teal-600 uppercase tracking-wider">
                    {currentUser.role}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {/* Role Switcher Menu */}
              {showRoleDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 max-h-[82vh] overflow-y-auto">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Switch Account Login
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Sign in as Guest, Owner, Manager, Cleaner, or Maintenance Tech:
                    </p>
                  </div>

                  <div className="p-1.5 space-y-1">
                    <div className="px-2.5 pt-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Core Portals
                    </div>
                    {primaryUsers.map((user) => {
                      const isSelected = user.id === currentUser.id;
                      return (
                        <button
                          key={user.id}
                          onClick={() => handleSelectAccount(user)}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                            isSelected ? 'bg-teal-50 text-teal-900 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold truncate">{user.name}</span>
                              <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {user.role}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              {user.title}
                            </p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />}
                        </button>
                      );
                    })}

                    <div className="px-2.5 pt-2.5 border-t border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-teal-700">
                      Field Staff Logins (Cleaners & Maintenance)
                    </div>
                    {fieldStaffUsers.map((user) => {
                      const isSelected = user.id === currentUser.id;
                      return (
                        <button
                          key={user.id}
                          onClick={() => handleSelectAccount(user)}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                            isSelected ? 'bg-teal-50 text-teal-900 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold truncate">{user.name}</span>
                              <span
                                className={`text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded-full ${
                                  user.role === 'cleaner'
                                    ? 'bg-teal-100 text-teal-800'
                                    : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                {user.role}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              {user.specialty || user.title}
                            </p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 mt-1 rounded-b-xl flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Role-based Access Active
                    </span>
                    <span className="text-slate-400">OCRP v3.0</span>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-3">
          <div className="flex flex-col space-y-1">
            <button
              onClick={() => { setActiveTab('rentals'); setMobileMenuOpen(false); }}
              className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                activeTab === 'rentals' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
              }`}
            >
              Browse Rentals
            </button>

            {currentUser.role === 'guest' && (
              <button
                onClick={() => { setActiveTab('trips'); setMobileMenuOpen(false); }}
                className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                  activeTab === 'trips' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                }`}
              >
                My Trips
              </button>
            )}

            {currentUser.role === 'owner' && (
              <button
                onClick={() => { setActiveTab('owner'); setMobileMenuOpen(false); }}
                className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                  activeTab === 'owner' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                }`}
              >
                Owner Portal
              </button>
            )}

            {currentUser.role === 'manager' && (
              <button
                onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false); }}
                className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                  activeTab === 'dashboard' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                }`}
              >
                Manager Dashboard {pendingManagerAssignCount > 0 ? `(${pendingManagerAssignCount} pending)` : ''}
              </button>
            )}

            {(currentUser.role === 'cleaner' || currentUser.role === 'maintenance') && (
              <button
                onClick={() => { setActiveTab('staff'); setMobileMenuOpen(false); }}
                className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                  activeTab === 'staff' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                }`}
              >
                {currentUser.role === 'cleaner' ? 'Cleaner Portal' : 'Maintenance Portal'}
                {staffUnreadCount > 0 ? ` (${staffUnreadCount} new)` : ''}
              </button>
            )}

            <button
              onClick={() => { setActiveTab('guide'); setMobileMenuOpen(false); }}
              className={`text-left px-3 py-2 rounded-lg text-sm font-semibold ${
                activeTab === 'guide' ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
              }`}
            >
              Ocean City Guide
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2.5 text-xs text-slate-500">
            <div className="flex items-center justify-between">
              <span>Signed in as: <strong>{currentUser.name}</strong></span>
              <span className="font-semibold text-teal-600 uppercase">{currentUser.role}</span>
            </div>
            <div className="flex items-center justify-between">
              {googleUserEmail ? (
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Workspace: {googleUserEmail} (Sign out)</span>
                </button>
              ) : (
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  isLoading={isSigningInGoogle}
                  label="Sign in with Google"
                  compact
                />
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

