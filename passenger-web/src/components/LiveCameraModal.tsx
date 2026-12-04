import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, CheckCircle2, X, ShieldCheck, AlertTriangle } from 'lucide-react';

interface LiveCameraModalProps {
  title: string;
  subtitle: string;
  facing?: 'user' | 'environment';
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
}

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  title,
  subtitle,
  facing = 'user',
  onCapture,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [activeFacing, setActiveFacing] = useState<'user' | 'environment'>(facing);
  const [capturedUrl, setCapturedUrl] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    setActiveFacing(facing);
  }, [facing]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async (targetFacing: 'user' | 'environment' = activeFacing) => {
    setCameraError(null);
    setCameraReady(false);
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live browser camera is required for photo capture (saved file uploads are disabled).',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: targetFacing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Camera permission denied or no camera found. Please enable your device camera — gallery uploads are not allowed.',
      );
    }
  };

  useEffect(() => {
    startCamera(activeFacing);
    return () => {
      stopCamera();
    };
  }, [activeFacing]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 480;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedUrl(dataUrl);
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedUrl('');
    startCamera(activeFacing);
  };

  const handleConfirm = () => {
    if (!capturedUrl) return;
    stopCamera();
    onCapture(capturedUrl);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2 text-amber-400">
              <Camera className="w-5 h-5" />
              <span>{title}</span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-[11px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-3 py-1.5 rounded-lg flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 flex-shrink-0" />
            <span>
              {activeFacing === 'environment'
                ? 'Live Picture Camera (Not a Selfie) — Gallery uploads blocked.'
                : 'Live Selfie Camera — Gallery uploads blocked.'}
            </span>
          </div>
          {!capturedUrl && (
            <button
              type="button"
              onClick={() =>
                setActiveFacing((prev) => (prev === 'user' ? 'environment' : 'user'))
              }
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[10px] flex-shrink-0"
            >
              Switch Camera
            </button>
          )}
        </div>

        {/* Live Video or Captured Frame */}
        <div className="relative h-64 rounded-xl bg-slate-950 border-2 border-amber-500/50 overflow-hidden flex items-center justify-center">
          {capturedUrl ? (
            <img src={capturedUrl} alt="Live Capture" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <div className="p-4 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-xs text-rose-300">{cameraError}</p>
              <button
                type="button"
                onClick={() => startCamera(activeFacing)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-amber-400 text-xs font-bold"
              >
                Retry Camera
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  activeFacing === 'user' ? '-scale-x-100' : ''
                }`}
              />
              {!cameraReady && (
                <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center text-xs text-slate-300">
                  Starting {activeFacing === 'environment' ? 'rear' : 'front'} camera...
                </div>
              )}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                {activeFacing === 'user' ? (
                  <div className="w-36 h-44 rounded-full border-2 border-dashed border-amber-400/70" />
                ) : (
                  <div className="w-48 h-52 rounded-2xl border-2 border-dashed border-emerald-400/70" />
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex gap-2.5">
          {!capturedUrl ? (
            <button
              type="button"
              disabled={!cameraReady}
              onClick={handleSnap}
              className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              <span>TAKE LIVE PHOTO</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>USE LIVE PHOTO</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
