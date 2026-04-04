'use client';

import { Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Floating Action Button pro rychlý přístup k filtrům
 */
export default function FloatingFilterButton({ onClick, filtersActive = false }) {
  const handleClick = () => {
    // Haptic feedback
    if ('vibrate' in navigator) {
      navigator.vibrate(10);
    }
    onClick();
  };
  
  return (
    <Button
      onClick={handleClick}
      className={`fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-40 md:hidden transition-all active:scale-95 ${
        filtersActive 
          ? 'bg-blue-600 hover:bg-blue-700' 
          : 'bg-gradient-to-br from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700'
      }`}
    >
      <Filter className="h-6 w-6 text-white" />
      {filtersActive && (
        <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 rounded-full text-xs text-white flex items-center justify-center font-bold">
          !
        </span>
      )}
    </Button>
  );
}
