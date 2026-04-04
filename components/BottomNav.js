'use client';

import { useState } from 'react';
import { Home, Search, Filter, Calendar as CalendarIcon } from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';

/**
 * Bottom Navigation Bar - mobilní navigace
 */
export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  
  const navItems = [
    { icon: Home, label: 'Akce', path: '/' },
    { icon: Search, label: 'Hledat', path: '/search' },
    { icon: CalendarIcon, label: 'Kalendář', path: '/calendar' },
    { icon: Filter, label: 'Filtry', path: '/filters' },
  ];
  
  const handleNavClick = (path) => {
    // Haptic feedback (vibrace na mobilech)
    if ('vibrate' in navigator) {
      navigator.vibrate(10);
    }
    
    if (path === pathname) {
      // Scroll to top pokud už jsme na stejné stránce
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      router.push(path);
    }
  };
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 md:hidden safe-area-bottom">
      <div className="grid grid-cols-4 h-16">
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          const Icon = item.icon;
          
          return (
            <button
              key={item.path}
              onClick={() => handleNavClick(item.path)}
              className={`flex flex-col items-center justify-center gap-1 transition-colors active:bg-gray-100 ${
                isActive 
                  ? 'text-blue-600' 
                  : 'text-gray-600'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'scale-110' : ''} transition-transform`} />
              <span className={`text-xs font-medium ${isActive ? 'text-blue-600' : 'text-gray-600'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
