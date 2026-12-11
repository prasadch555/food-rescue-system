import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'Available Food', to: '/available-food' },
    { label: 'Rescue Map', to: '/map' },
    { label: 'NGOs', to: '/#ngos' },
  ];

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' && !location.hash : location.pathname === to;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#1E2421]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#1B5E3F] whitespace-nowrap shrink-0 font-display focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5E3F]"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M3 16C5.5 11.5 9.5 9 12 9C14.5 9 18.5 11.5 21 16"
              stroke="#1B5E3F"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M12 4C9.5 6 8.5 8.2 9.5 10.5C11.8 10.8 14.2 9.4 15.2 6.8C15.6 5.7 15.5 4.7 15.2 4C13.9 4 12.8 4 12 4Z"
              fill="#D96B27"
            />
            <path d="M2 18.5H22" stroke="#1B5E3F" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span>FoodBridge</span>
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A6560]"
        >
          {navLinks.map((item) =>
            item.to.startsWith('/#') ? (
              <a
                key={item.label}
                href={item.to}
                className="hover:text-[#1B5E3F] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#1B5E3F]/40"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  isActive(item.to)
                    ? 'text-[#1B5E3F] border-[#1B5E3F]'
                    : 'border-transparent hover:text-[#1B5E3F] hover:border-[#1B5E3F]/40'
                }`}
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="hidden md:flex items-center gap-5 shrink-0">
          {firebaseUser ? (
            <Link
              to={profile ? '/dashboard' : '/onboarding'}
              className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E] transition-colors whitespace-nowrap shrink-0"
            >
              {profile ? 'Open Dashboard' : 'Complete Profile'}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-[#1E2421] hover:text-[#1B5E3F] transition-colors whitespace-nowrap shrink-0"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E] transition-colors whitespace-nowrap shrink-0"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 rounded-lg text-[#1E2421] hover:bg-[#1E2421]/5"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-[#1E2421]/10 px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-2">
            {navLinks.map((item) =>
              item.to.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-2 text-sm font-medium text-[#1E2421] hover:text-[#1B5E3F]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-2 text-sm font-medium text-[#1E2421] hover:text-[#1B5E3F]"
                >
                  {item.label}
                </Link>
              )
            )}
          </div>
          <div className="pt-3 border-t border-[#1E2421]/10 flex items-center gap-3">
            {firebaseUser ? (
              <Link
                to={profile ? '/dashboard' : '/onboarding'}
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-4 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium"
              >
                {profile ? 'Open Dashboard' : 'Complete Profile'}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-medium text-[#1E2421]"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
