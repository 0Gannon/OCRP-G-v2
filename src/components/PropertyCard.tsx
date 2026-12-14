import React, { useState } from 'react';
import { 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  Heart, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  ShieldCheck, 
  Waves,
  Zap
} from 'lucide-react';
import { Property } from '../types';

interface PropertyCardProps {
  property: Property;
  onSelectProperty: (property: Property) => void;
  onInstantBook: (property: Property) => void;
  isFavorite: boolean;
  onToggleFavorite: (propertyId: string) => void;
  viewMode?: 'grid' | 'list';
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onSelectProperty,
  onInstantBook,
  isFavorite,
  onToggleFavorite,
  viewMode = 'grid',
}) => {
  const [currentImgIndex, setCurrentImgIndex] = useState(0);

  const nextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImgIndex((prev) => (prev + 1) % property.images.length);
  };

  const prevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImgIndex((prev) => (prev - 1 + property.images.length) % property.images.length);
  };

  if (viewMode === 'list') {
    return (
      <div 
        onClick={() => onSelectProperty(property)}
        className="group bg-white rounded-3xl border border-slate-200/90 hover:border-teal-500/50 shadow-xs hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col md:flex-row cursor-pointer"
      >
        {/* Image Box */}
        <div className="relative md:w-80 h-64 md:h-auto shrink-0 overflow-hidden bg-slate-100">
          <img
            src={property.images[currentImgIndex]?.url || property.images[0]?.url}
            alt={property.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          {/* Favorite button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(property.id);
            }}
            className="absolute top-3 right-3 p-2 rounded-full bg-white/80 hover:bg-white backdrop-blur-md shadow-xs text-slate-700 hover:text-rose-500 transition-colors"
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>

          {/* Proximity Pill */}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-[11px] font-semibold text-white">
            {property.proximityToBeach}
          </div>
        </div>

        {/* Content Box */}
        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">
                {property.neighborhood} · {property.type}
              </span>
              <div className="flex items-center gap-1 text-xs font-bold text-slate-800">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{property.rating.toFixed(2)}</span>
                <span className="text-slate-400 font-normal">({property.reviewCount})</span>
              </div>
            </div>

            <h3 className="text-xl font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-1">
              {property.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1 line-clamp-2">
              {property.tagline}
            </p>

            {/* Spec Chips */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 mt-4">
              <span className="flex items-center gap-1.5">
                <Bed className="w-4 h-4 text-slate-400" />
                {property.bedrooms} Bedrooms
              </span>
              <span className="flex items-center gap-1.5">
                <Bath className="w-4 h-4 text-slate-400" />
                {property.bathrooms} Baths
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-400" />
                Sleeps {property.sleeps}
              </span>
            </div>

            {/* Amenities preview */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {property.amenities.slice(0, 4).map((a) => (
                <span key={a} className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-medium text-slate-600">
                  {a}
                </span>
              ))}
            </div>
          </div>

          {/* Pricing & CTA */}
          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-black text-slate-900">${property.pricePerNight}</span>
                <span className="text-xs font-semibold text-slate-500">/ night</span>
              </div>
              <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                <Zap className="w-3 h-3" /> Direct Rate (No OTA markups)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectProperty(property);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-colors"
              >
                View Details
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onInstantBook(property);
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-xs font-bold text-white shadow-xs transition-colors"
              >
                Book Direct
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Grid View
  return (
    <div 
      onClick={() => onSelectProperty(property)}
      className="group bg-white rounded-3xl border border-slate-200/80 hover:border-teal-500/50 shadow-xs hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col cursor-pointer"
    >
      {/* Photo Carousel Area */}
      <div className="relative aspect-4/3 w-full overflow-hidden bg-slate-100">
        <img
          src={property.images[currentImgIndex]?.url || property.images[0]?.url}
          alt={property.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Carousel Prev/Next Buttons */}
        {property.images.length > 1 && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={prevImage}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={nextImage}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center transition-all"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Carousel Dots */}
        {property.images.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
            {property.images.map((_, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  idx === currentImgIndex ? 'w-3.5 bg-white' : 'bg-white/60'
                }`}
              />
            ))}
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1 items-start">
          <span className="px-2.5 py-1 rounded-full bg-slate-900/85 backdrop-blur-md text-[10px] font-bold tracking-wider text-teal-300 uppercase">
            {property.neighborhood}
          </span>
          {property.isSuperhost && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/90 text-[10px] font-bold text-white shadow-xs">
              ★ Superhost
            </span>
          )}
        </div>

        {/* Favorite Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(property.id);
          }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/80 hover:bg-white backdrop-blur-md shadow-xs text-slate-700 hover:text-rose-500 transition-colors"
          title="Save to favorites"
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        {/* Proximity Floating Badge */}
        <div className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-teal-950/80 backdrop-blur-md text-[10px] font-medium text-teal-200">
          {property.proximityToBeach}
        </div>
      </div>

      {/* Property Details */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-1 text-xs mb-1">
            <span className="text-slate-500 font-medium">{property.type}</span>
            <div className="flex items-center gap-1 font-bold text-slate-800">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{property.rating.toFixed(2)}</span>
              <span className="text-slate-400 font-normal">({property.reviewCount})</span>
            </div>
          </div>

          <h3 className="text-base font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-1">
            {property.name}
          </h3>

          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
            {property.tagline}
          </p>

          {/* Specs */}
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mt-3 pt-3 border-t border-slate-100">
            <span className="flex items-center gap-1">
              <Bed className="w-3.5 h-3.5 text-slate-400" />
              {property.bedrooms} Beds
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Bath className="w-3.5 h-3.5 text-slate-400" />
              {property.bathrooms} Baths
            </span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              Sleeps {property.sleeps}
            </span>
          </div>
        </div>

        {/* Price & Book Action */}
        <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-black text-slate-900">${property.pricePerNight}</span>
              <span className="text-[11px] font-semibold text-slate-500">/ night</span>
            </div>
            <span className="text-[10px] text-teal-700 font-medium">Free linens & beach gear</span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onInstantBook(property);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            Book Direct
          </button>
        </div>
      </div>
    </div>
  );
};
