'use client';

/**
 * Skeleton Loader komponenty pro lepší UX při načítání
 */

export function EventCardSkeleton() {
  return (
    <div className="block p-3 md:p-4 border rounded-lg bg-white animate-pulse">
      <div className="flex gap-3">
        {/* Image skeleton */}
        <div className="w-20 h-20 md:w-24 md:h-24 bg-gray-200 rounded-lg flex-shrink-0" />
        
        <div className="flex-1 min-w-0 space-y-2">
          {/* Title skeleton */}
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          
          {/* Date skeleton */}
          <div className="h-3 bg-gray-200 rounded w-1/3" />
          
          {/* Venue skeleton */}
          <div className="h-3 bg-gray-200 rounded w-2/3" />
          
          {/* Badge skeleton */}
          <div className="h-5 bg-gray-200 rounded-full w-16" />
        </div>
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center px-4">
        <div className="h-6 bg-gray-200 rounded w-32" />
        <div className="flex gap-2">
          <div className="h-8 w-8 bg-gray-200 rounded" />
          <div className="h-8 w-8 bg-gray-200 rounded" />
        </div>
      </div>
      
      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-2 px-4">
        {[...Array(35)].map((_, i) => (
          <div key={i} className="aspect-square bg-gray-200 rounded" />
        ))}
      </div>
    </div>
  );
}

export function FiltersSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-10 bg-gray-200 rounded-lg" />
      <div className="flex flex-wrap gap-2">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-8 bg-gray-200 rounded-full w-20" />
        ))}
      </div>
    </div>
  );
}
