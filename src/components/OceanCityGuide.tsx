import React from 'react';
import { 
  Compass, 
  MapPin, 
  Sun, 
  Waves, 
  Utensils, 
  Sparkles, 
  ShieldCheck, 
  Fish, 
  Camera, 
  Bike,
  CheckCircle2,
  PhoneCall
} from 'lucide-react';
import { Property } from '../types';

interface OceanCityGuideProps {
  onSelectNeighborhoodFilter: (neighborhood: string) => void;
  onOpenAIConcierge: () => void;
}

export const OceanCityGuide: React.FC<OceanCityGuideProps> = ({
  onSelectNeighborhoodFilter,
  onOpenAIConcierge,
}) => {
  const neighborhoods = [
    {
      name: 'Downtown Boardwalk (Inlet to 27th St)',
      filterKey: 'Downtown Boardwalk',
      tagline: 'The vibrant historic heart of Ocean City with world-famous boardwalk, rides, and ocean pier.',
      image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&auto=format&fit=crop&q=80',
      highlights: [
        'Thrashers Cider Vinegar Boardwalk Fries',
        'Fisher’s Old Bay & Caramel Popcorn',
        'Trimper’s Historic Carousel & Haunted House',
        'Biking on the boards allowed until 11:00 AM daily',
        'Ocean City Inlet fishing jetty & surfing beaches'
      ],
      idealFor: 'Walkability, excitement, boardwalk treats, rides, and ocean sunrises.'
    },
    {
      name: 'Midtown Ocean City (28th to 90th St)',
      filterKey: 'Midtown Ocean City',
      tagline: 'Central coastal living with legendary waterfront dining, nightlife, and broad sandy dunes.',
      image: 'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=800&auto=format&fit=crop&q=80',
      highlights: [
        'Fager’s Island: Iconic sunset celebrations to the 1812 Overture',
        'Seacrets "Jamaica USA": Waterfront dining with toes in the sand',
        'Macky’s Bayside Bar & Grill: Dog-friendly bayside sunset dinners',
        'Ocean City Performing Arts Center & Convention Center',
        'Wide beaches with less foot traffic than downtown'
      ],
      idealFor: 'Couples, groups of friends, foodies, and sunset cocktails.'
    },
    {
      name: 'North Ocean City (91st to 146th St)',
      filterKey: 'North Ocean City',
      tagline: 'Quiet family-oriented coastal haven with luxury high-rises and Northside Park.',
      image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&auto=format&fit=crop&q=80',
      highlights: [
        'Northside Park (125th St): Crabbing pier, kayak launch, playground, Sunday ice cream concerts & fireworks',
        'Carousel Resort: Year-round indoor ice skating & heated pools',
        'Quieter, wider beaches ideal for toddlers and relaxing',
        'Easy hop across Delaware state line into Fenwick Island tax-free shopping'
      ],
      idealFor: 'Families with young children, multi-gen reunions, peaceful walks.'
    },
    {
      name: 'West Ocean City & Commercial Harbor',
      filterKey: 'West Ocean City',
      tagline: 'Maritime culture, deepwater marinas, crab houses, and fishing charter fleets.',
      image: 'https://images.unsplash.com/photo-1512915922686-57c11dde9b6b?w=800&auto=format&fit=crop&q=80',
      highlights: [
        'Harborside Bar & Grill: Birthplace of the original Orange Crush cocktail',
        'Sunset Marina: Multi-million dollar sportfishing yachts & marlin weigh-ins',
        'Crab Alley & Hooper’s: All-you-can-eat Maryland steamed blue crabs',
        'Tanger Outlets on Route 50 for coastal retail therapy',
        '5 minutes to Assateague Island National Seashore wild horses'
      ],
      idealFor: 'Boaters, anglers, seafood enthusiasts, and dog owners.'
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 animate-in fade-in duration-200">
      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold uppercase tracking-wider">
          <Compass className="w-4 h-4 text-teal-600" />
          <span>Curated by OC Rental Pro Local Hosts</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
          The Ocean City, MD Vacation Guide
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          From historic wooden boardwalk nostalgia and famous orange crushes to quiet North OC family beaches and Assateague wild ponies, explore everything that makes our coastal community magical.
        </p>

        <div className="pt-2">
          <button
            onClick={onOpenAIConcierge}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Chat with Salty Sandy for Tailored Tips</span>
          </button>
        </div>
      </div>

      {/* Crucial Beach Rules & Essentials */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-teal-400" />
          Ocean City Beach Essentials Every Visitor Should Know
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
            <h3 className="font-bold text-teal-300 text-sm mb-1">FREE Beach Access</h3>
            <p className="text-slate-300 leading-relaxed">
              Unlike many New Jersey or Delaware beaches, Ocean City beaches are 100% FREE! No beach tags or entrance passes required anywhere along our 10 miles of coast.
            </p>
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
            <h3 className="font-bold text-teal-300 text-sm mb-1">Beach Patrol Lifeguards</h3>
            <p className="text-slate-300 leading-relaxed">
              Guards are on duty daily from 10:00 AM to 5:30 PM from Memorial Day through Sunfest weekend. Always swim near an open lifeguard stand.
            </p>
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
            <h3 className="font-bold text-teal-300 text-sm mb-1">Boardwalk Bicycles</h3>
            <p className="text-slate-300 leading-relaxed">
              Bikes, surreys, and rollerblades are permitted from Memorial Day to Labor Day: 2:00 AM to 11:00 AM daily. Perfect for morning coffee cruises!
            </p>
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
            <h3 className="font-bold text-teal-300 text-sm mb-1">Pet Beach Guidelines</h3>
            <p className="text-slate-300 leading-relaxed">
              Dogs are welcomed on the beach and boardwalk between October 1st and April 30th! During peak summer, visit the 94th St Bayside Dog Playground.
            </p>
          </div>
        </div>
      </div>

      {/* Neighborhood Breakdown Cards */}
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">
          Ocean City Neighborhoods: Which Area Is Right for You?
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {neighborhoods.map((n, i) => (
            <div key={i} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
              <div>
                <div className="relative h-56 w-full overflow-hidden bg-slate-100">
                  <img
                    src={n.image}
                    alt={n.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h3 className="text-xl font-bold">{n.name}</h3>
                  </div>
                </div>

                <div className="p-6 space-y-4 text-xs text-slate-600">
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">
                    {n.tagline}
                  </p>

                  <div>
                    <span className="font-bold uppercase tracking-wider text-teal-800 text-[10px] block mb-2">
                      Local Highlights:
                    </span>
                    <ul className="space-y-1.5">
                      {n.highlights.map((h, j) => (
                        <li key={j} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="font-bold text-slate-900 block mb-0.5">Ideal For:</span>
                    <p className="text-slate-600">{n.idealFor}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Managed rentals available in this area</span>
                <button
                  onClick={() => onSelectNeighborhoodFilter(n.filterKey)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition-colors"
                >
                  Browse {n.name.split(' ')[0]} Rentals
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
