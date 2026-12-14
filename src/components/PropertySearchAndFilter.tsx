import React, { useState } from 'react';
import { 
  SlidersHorizontal, 
  RotateCcw, 
  LayoutGrid, 
  List, 
  DollarSign, 
  Bed, 
  Sparkles,
  ChevronDown,
  X
} from 'lucide-react';
import { PropertyType } from '../types';

interface PropertySearchAndFilterProps {
  totalResults: number;
  minBedrooms: number;
  setMinBedrooms: (val: number) => void;
  maxPrice: number;
  setMaxPrice: (val: number) => void;
  selectedPropertyType: string;
  setSelectedPropertyType: (val: string) => void;
  selectedAmenities: string[];
  onToggleAmenity: (amenity: string) => void;
  sortBy: string;
  setSortBy: (val: string) => void;
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export const PropertySearchAndFilter: React.FC<PropertySearchAndFilterProps> = ({
  totalResults,
  minBedrooms,
  setMinBedrooms,
  maxPrice,
  setMaxPrice,
  selectedPropertyType,
  setSelectedPropertyType,
  selectedAmenities,
  onToggleAmenity,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  onResetFilters,
  hasActiveFilters,
}) => {
  const [expandedFilters, setExpandedFilters] = useState(false);

  const allAmenitiesList = [
    'Direct Oceanfront',
    'Outdoor Pool',
    'Heated Indoor Pool',
    'Private Hot Tub',
    'Pet Friendly',
    'Private Boat Slip',
    'Elevator',
    'EV Charger',
    'Linen Service Included',
    'Complimentary Beach Chairs & Umbrella',
    'Assigned Parking Spaces',
    'Outdoor Gas Grill'
  ];

  const propertyTypes: PropertyType[] = [
    'Oceanfront Condo',
    'Bayfront Townhome',
    'Luxury Beachfront House',
    'Boardwalk Suite',
    'Marina Canal Villa',
  ];

  return (
    <div className="bg-white border-b border-slate-200 sticky top-20 z-30 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Results Count & Filter Pills */}
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-slate-800">
              {totalResults} {totalResults === 1 ? 'Property' : 'Properties'} Available
            </span>

            {hasActiveFilters && (
              <button
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* Right: Quick Controls & Toggles */}
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            {/* Bedrooms selector quick pill */}
            <div className="hidden sm:flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-700">
              <span className="px-2 text-slate-500 font-medium">Beds:</span>
              {[0, 2, 3, 4].map((num) => (
                <button
                  key={num}
                  onClick={() => setMinBedrooms(num)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    minBedrooms === num ? 'bg-white text-teal-800 shadow-2xs font-bold' : 'hover:text-slate-900'
                  }`}
                >
                  {num === 0 ? 'Any' : `${num}+`}
                </button>
              ))}
            </div>

            {/* Filter Drawer Toggle */}
            <button
              onClick={() => setExpandedFilters(!expandedFilters)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                expandedFilters || selectedAmenities.length > 0 || maxPrice < 500
                  ? 'bg-teal-50 border-teal-300 text-teal-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 text-teal-600" />
              <span>Filters</span>
              {(selectedAmenities.length > 0 || minBedrooms > 0 || selectedPropertyType !== 'All') && (
                <span className="w-4 h-4 rounded-full bg-teal-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {(selectedAmenities.length > 0 ? 1 : 0) + (minBedrooms > 0 ? 1 : 0) + (selectedPropertyType !== 'All' ? 1 : 0)}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-slate-100 hover:bg-slate-200/80 text-slate-800 font-semibold text-xs sm:text-sm py-2 px-3 pr-7 rounded-xl border-none focus:outline-hidden cursor-pointer"
              >
                <option value="recommended">Featured / Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating_desc">Highest Guest Rating</option>
                <option value="bedrooms_desc">Most Bedrooms</option>
              </select>
            </div>

            {/* Grid vs List View */}
            <div className="hidden md:flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'list' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Filter Panel */}
        {expandedFilters && (
          <div className="mt-4 pt-4 border-t border-slate-200 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Max Price Slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Max Nightly Rate
                  </label>
                  <span className="text-sm font-extrabold text-teal-700">
                    ${maxPrice} / night
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={600}
                  step={25}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>$150/nt</span>
                  <span>$350/nt</span>
                  <span>$600+/nt</span>
                </div>
              </div>

              {/* Property Type Selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Property Category
                </label>
                <select
                  value={selectedPropertyType}
                  onChange={(e) => setSelectedPropertyType(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 focus:outline-hidden"
                >
                  <option value="All">All Property Types</option>
                  {propertyTypes.map((pt) => (
                    <option key={pt} value={pt}>{pt}</option>
                  ))}
                </select>
              </div>

              {/* Bedrooms on Mobile */}
              <div className="sm:hidden">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Minimum Bedrooms
                </label>
                <div className="flex gap-2">
                  {[0, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => setMinBedrooms(n)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
                        minBedrooms === n ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {n === 0 ? 'Any' : `${n}+`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amenities Grid */}
              <div className="md:col-span-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Must-Have Coastal Amenities & Features
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {allAmenitiesList.map((amenity) => {
                    const checked = selectedAmenities.includes(amenity);
                    return (
                      <label
                        key={amenity}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'bg-teal-50/80 border-teal-400 text-teal-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleAmenity(amenity)}
                          className="rounded text-teal-600 focus:ring-teal-500 accent-teal-600"
                        />
                        <span className="truncate">{amenity}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Panel Actions */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {selectedAmenities.length} filter{selectedAmenities.length === 1 ? '' : 's'} selected
              </span>
              <button
                onClick={() => setExpandedFilters(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
