import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import { Property, PropertyImage } from '../types';

interface HighQualityGalleryModalProps {
  property: Property;
  onClose: () => void;
  initialIndex?: number;
}

export const HighQualityGalleryModal: React.FC<HighQualityGalleryModalProps> = ({
  property,
  onClose,
  initialIndex = 0,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);

  const categories = [
    { key: 'all', label: 'All Photos' },
    { key: 'living', label: 'Living Spaces' },
    { key: 'master', label: 'Bedrooms & Baths' },
    { key: 'kitchen', label: 'Kitchen & Dining' },
    { key: 'balcony', label: 'Balcony & Ocean Views' },
    { key: 'exterior', label: 'Exterior & Beach' },
    { key: 'amenities', label: 'Resort Amenities' },
  ];

  const filteredImages: PropertyImage[] = activeCategory === 'all'
    ? property.images
    : property.images.filter(img => img.category === activeCategory);

  const displayImages = filteredImages.length > 0 ? filteredImages : property.images;
  const currentPhoto = displayImages[currentIndex] || displayImages[0];

  const nextPhoto = () => {
    setCurrentIndex((prev) => (prev + 1) % displayImages.length);
  };

  const prevPhoto = () => {
    setCurrentIndex((prev) => (prev - 1 + displayImages.length) % displayImages.length);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-lg flex flex-col text-white animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div>
          <h2 className="text-lg font-bold truncate max-w-xl text-white">
            {property.name}
          </h2>
          <p className="text-xs text-slate-400">
            {currentIndex + 1} of {displayImages.length} photos · Ocean City, MD
          </p>
        </div>

        {/* Category Tabs */}
        <div className="hidden md:flex items-center gap-1.5 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat.key}
              onClick={() => {
                setActiveCategory(cat.key);
                setCurrentIndex(0);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                activeCategory === cat.key
                  ? 'bg-teal-500 text-white'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Main Image Stage */}
      <div className="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-hidden select-none">
        {displayImages.length > 1 && (
          <button
            onClick={prevPhoto}
            className="absolute left-4 sm:left-8 z-10 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition-all hover:scale-105"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div className="max-w-5xl max-h-full flex flex-col items-center">
          <img
            src={currentPhoto?.url}
            alt={currentPhoto?.caption || property.name}
            className="max-h-[72vh] max-w-full object-contain rounded-2xl shadow-2xl"
          />
          {currentPhoto?.caption && (
            <div className="mt-3 text-center px-4 py-1.5 rounded-xl bg-black/60 backdrop-blur-md text-xs sm:text-sm text-slate-200">
              {currentPhoto.caption}
            </div>
          )}
        </div>

        {displayImages.length > 1 && (
          <button
            onClick={nextPhoto}
            className="absolute right-4 sm:right-8 z-10 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md transition-all hover:scale-105"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      <div className="px-6 py-4 border-t border-white/10 shrink-0 overflow-x-auto flex items-center justify-center gap-2">
        {displayImages.map((img, idx) => (
          <button
            key={idx}
            onClick={() => setCurrentIndex(idx)}
            className={`w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
              idx === currentIndex ? 'border-teal-400 scale-105' : 'border-transparent opacity-60 hover:opacity-100'
            }`}
          >
            <img src={img.url} alt="" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
};
