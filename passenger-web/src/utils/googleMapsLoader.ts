const STORAGE_KEY = 'hikers_google_maps_api_key';

declare global {
  interface Window {
    google?: any;
    gm_authFailure?: () => void;
  }
}

let loadPromise: Promise<any> | null = null;
let loadedKey = '';

export function getGoogleMapsApiKey(): string {
  try {
    const local = localStorage.getItem(STORAGE_KEY)?.trim();
    if (local) return local;
  } catch {}
  const envKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY;
  return typeof envKey === 'string' ? envKey.trim() : '';
}

export function saveGoogleMapsApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {}
  loadPromise = null;
  loadedKey = '';
}

export function loadGoogleMapsApi(apiKey: string): Promise<any> {
  if (!apiKey) {
    return Promise.reject(new Error('Missing Google Maps API key'));
  }
  if (window.google?.maps && loadedKey === apiKey) {
    return Promise.resolve(window.google.maps);
  }
  if (loadPromise && loadedKey === apiKey) {
    return loadPromise;
  }

  loadedKey = apiKey;
  loadPromise = new Promise((resolve, reject) => {
    window.gm_authFailure = () => {
      loadPromise = null;
      reject(new Error('Google Maps API key authentication failed'));
    };

    const existing = document.getElementById('hikers-google-maps-sdk') as HTMLScriptElement | null;
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = 'hikers-google-maps-sdk';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loadPromise = null;
        reject(new Error('Google Maps SDK failed to initialize'));
      }
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to download Google Maps SDK'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
