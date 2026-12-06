import React, { useEffect, useRef, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import {
  filterPopularPlaces,
  SaPlaceSuggestion,
  searchSouthAfricaLocations,
} from '../utils/saLocations';

interface LocationSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectPlace: (place: SaPlaceSuggestion) => void;
  placeholder: string;
  disabled?: boolean;
  variant?: 'light' | 'dark';
  icon?: 'pickup' | 'dropoff' | 'stop';
  onUseCurrentLocation?: () => void;
  locating?: boolean;
}

export const LocationSearchInput: React.FC<LocationSearchInputProps> = ({
  value,
  onChange,
  onSelectPlace,
  placeholder,
  disabled = false,
  variant = 'light',
  icon = 'pickup',
  onUseCurrentLocation,
  locating = false,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SaPlaceSuggestion[]>(() => filterPopularPlaces(value));
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Instant local filtering + debounced live South Africa geocoding
  useEffect(() => {
    if (!open || disabled) return;

    const instant = filterPopularPlaces(value);
    setResults(instant);
    setHighlightIdx(0);

    if (value.trim().length < 2) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const found = await searchSouthAfricaLocations(value, controller.signal);
      if (!controller.signal.aborted) {
        setResults(found);
        setHighlightIdx(0);
        setLoading(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [value, open, disabled]);

  const selectItem = (place: SaPlaceSuggestion) => {
    onSelectPlace(place);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectItem(results[highlightIdx] || results[0]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const isDark = variant === 'dark';

  return (
    <div ref={containerRef} className="relative flex-1">
      <div className="relative flex items-center">
        {icon === 'pickup' ? (
          <MapPin
            className={`w-4 h-4 absolute left-3 pointer-events-none ${
              isDark ? 'text-amber-400' : 'text-[#0B1320]'
            }`}
          />
        ) : icon === 'dropoff' ? (
          <Search
            className={`w-4 h-4 absolute left-3 pointer-events-none ${
              isDark ? 'text-emerald-400' : 'text-emerald-600'
            }`}
          />
        ) : (
          <MapPin className="w-4 h-4 absolute left-3 pointer-events-none text-emerald-500" />
        )}

        <input
          type="text"
          disabled={disabled}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={
            isDark
              ? `w-full bg-[#0B1320] border border-[#1E2D44] rounded-xl py-3 pl-10 ${
                  onUseCurrentLocation ? 'pr-16' : 'pr-9'
                } text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 transition`
              : `w-full bg-slate-100 border border-slate-200 rounded-xl py-2.5 pl-9 ${
                  onUseCurrentLocation ? 'pr-16' : 'pr-8'
                } text-xs font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1320] transition`
          }
        />

        <div className="absolute right-2 flex items-center gap-1">
          {loading || locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
          ) : (
            value.length > 0 &&
            !disabled && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(true);
                }}
                aria-label="Clear location"
                className={
                  isDark
                    ? 'p-0.5 rounded text-slate-400 hover:text-white'
                    : 'p-0.5 rounded text-slate-400 hover:text-slate-700'
                }
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )
          )}
          {onUseCurrentLocation && !disabled && (
            <button
              type="button"
              disabled={locating}
              onClick={() => {
                setOpen(false);
                onUseCurrentLocation();
              }}
              title="Detect my current location"
              aria-label="Detect my current location"
              className={
                isDark
                  ? 'p-1 rounded-lg bg-[#162338] border border-[#1E2D44] text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition'
                  : 'p-1 rounded-lg bg-white border border-slate-200 text-amber-600 hover:bg-amber-500 hover:text-slate-950 transition shadow-sm'
              }
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {open && !disabled && (
        <div
          className={`absolute left-0 right-0 mt-1.5 z-50 rounded-xl border shadow-2xl overflow-hidden max-h-64 overflow-y-auto ${
            isDark
              ? 'bg-[#0E1726] border-[#1E2D44] text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          {onUseCurrentLocation && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                onUseCurrentLocation();
              }}
              className={`w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 border-b transition ${
                isDark
                  ? 'bg-[#111C2E] hover:bg-[#162338] border-[#1E2D44] text-amber-400'
                  : 'bg-amber-50/70 hover:bg-amber-100/70 border-slate-200 text-[#0B1320]'
              }`}
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
              ) : (
                <LocateFixed className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold">
                  {locating ? 'Detecting your current location...' : 'Use my current location'}
                </p>
                <p
                  className={`text-[10px] ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  Auto-detect GPS &amp; street address
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500">
                GPS
              </span>
            </button>
          )}
          <div
            className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider flex items-center justify-between border-b ${
              isDark
                ? 'bg-[#0B1320] border-[#1E2D44] text-slate-400'
                : 'bg-slate-50 border-slate-100 text-slate-500'
            }`}
          >
            <span>
              {value.trim().length < 2
                ? 'Popular South Africa Locations'
                : loading
                  ? 'Searching South Africa...'
                  : `${results.length} location${results.length === 1 ? '' : 's'} found`}
            </span>
            <span className="text-amber-500">ZA Search</span>
          </div>

          {results.length === 0 ? (
            <div className="px-3.5 py-4 text-xs text-center text-slate-400">
              No matching South African address found. Try typing a town, mall, or street name (e.g. Polokwane, Sandton, Hatfield).
            </div>
          ) : (
            results.map((place, idx) => {
              const active = idx === highlightIdx;
              return (
                <button
                  key={place.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectItem(place);
                  }}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition border-b last:border-b-0 ${
                    isDark
                      ? `${
                          active ? 'bg-[#162338]' : 'hover:bg-[#162338]/70'
                        } border-[#1E2D44]/60`
                      : `${
                          active ? 'bg-slate-100' : 'hover:bg-slate-50'
                        } border-slate-100`
                  }`}
                >
                  <MapPin
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      place.source === 'live' ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold truncate ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {place.name}
                    </p>
                    <p
                      className={`text-[11px] truncate ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {place.subtitle}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                      isDark
                        ? 'bg-[#0B1320] text-amber-400 border border-[#1E2D44]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {place.region}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
