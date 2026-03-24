import React, { useState, useRef, useEffect } from 'react';
import type { EarImage, User } from '@/types';
import {
  X, ZoomIn, ZoomOut, RotateCw, Maximize2, Minimize2, ChevronLeft, ChevronRight,
  Ear, Clock, User as UserIcon, CheckCircle2, AlertCircle, Eye
} from 'lucide-react';

interface EarImageViewerProps {
  images: EarImage[];
  initialIndex?: number;
  onClose: () => void;
  allUsers?: User[];
}

const EarImageViewer: React.FC<EarImageViewerProps> = ({ images, initialIndex = 0, onClose, allUsers = [] }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const currentImage = images[currentIndex];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape': onClose(); break;
        case 'ArrowLeft': goToPrev(); break;
        case 'ArrowRight': goToNext(); break;
        case '+': case '=': handleZoomIn(); break;
        case '-': handleZoomOut(); break;
        case 'r': handleRotate(); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, zoom]);

  const goToNext = () => {
    if (currentIndex < images.length - 1) {
      setCurrentIndex(prev => prev + 1);
      resetView();
    }
  };

  const goToPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      resetView();
    }
  };

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.25, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.25));
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);

  const resetView = () => {
    setZoom(1);
    setRotation(0);
    setPanOffset({ x: 0, y: 0 });
  };

  const toggleFullscreen = () => {
    if (!isFullscreen && containerRef.current) {
      containerRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setIsFullscreen(!isFullscreen);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleMouseUp = () => setIsPanning(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) handleZoomIn();
    else handleZoomOut();
  };

  const getUserName = (userId?: string) => {
    if (!userId) return 'Unknown';
    const user = allUsers.find(u => u.id === userId);
    return user?.full_name || 'Unknown';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-100 text-green-700 border-green-200';
      case 'flagged': return 'bg-red-100 text-red-700 border-red-200';
      case 'reviewed': return 'bg-blue-100 text-blue-700 border-blue-200';
      default: return 'bg-amber-100 text-amber-700 border-amber-200';
    }
  };

  if (!currentImage) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-black/90 z-[100] flex flex-col"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/50 backdrop-blur-sm border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
            currentImage.ear_side === 'left' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'
          }`}>
            <Ear className={`w-4 h-4 ${currentImage.ear_side === 'right' ? 'transform scale-x-[-1]' : ''}`} />
          </div>
          <div>
            <h3 className="text-white text-sm font-semibold">
              {currentImage.ear_side === 'left' ? 'Left' : 'Right'} Ear Image
            </h3>
            <p className="text-white/50 text-xs">
              {currentIndex + 1} of {images.length} &middot; {currentImage.file_name || 'Image'}
            </p>
          </div>
          <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${getStatusColor(currentImage.review_status)}`}>
            {currentImage.review_status.charAt(0).toUpperCase() + currentImage.review_status.slice(1)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* Zoom Controls */}
          <button onClick={handleZoomOut} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Zoom Out (-)">
            <ZoomOut className="w-5 h-5" />
          </button>
          <span className="text-white/70 text-xs font-mono min-w-[3rem] text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={handleZoomIn} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Zoom In (+)">
            <ZoomIn className="w-5 h-5" />
          </button>
          <div className="w-px h-6 bg-white/20 mx-1" />
          <button onClick={handleRotate} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Rotate (R)">
            <RotateCw className="w-5 h-5" />
          </button>
          <button onClick={toggleFullscreen} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Fullscreen">
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
          <button onClick={resetView} className="px-3 py-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors text-xs font-medium">
            Reset
          </button>
          <div className="w-px h-6 bg-white/20 mx-1" />
          <button onClick={onClose} className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Close (Esc)">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div className="flex-1 flex items-center justify-center relative overflow-hidden">
        {/* Navigation Arrows */}
        {currentIndex > 0 && (
          <button
            onClick={goToPrev}
            className="absolute left-4 z-10 w-12 h-12 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center transition-all backdrop-blur-sm"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        {currentIndex < images.length - 1 && (
          <button
            onClick={goToNext}
            className="absolute right-4 z-10 w-12 h-12 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center transition-all backdrop-blur-sm"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

        {/* Image */}
        <div
          className={`${zoom > 1 ? 'cursor-grab' : 'cursor-zoom-in'} ${isPanning ? 'cursor-grabbing' : ''}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onClick={() => { if (zoom === 1) handleZoomIn(); }}
        >
          <img
            src={currentImage.image_url}
            alt={`${currentImage.ear_side} ear`}
            className="max-h-[70vh] max-w-[80vw] object-contain select-none transition-transform duration-150"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom}) rotate(${rotation}deg)`,
            }}
            draggable={false}
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/placeholder.svg';
            }}
          />
        </div>
      </div>

      {/* Bottom Info Bar */}
      <div className="px-4 py-3 bg-black/50 backdrop-blur-sm border-t border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6 text-xs text-white/60">
            <div className="flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5" />
              <span>Uploaded by: <span className="text-white/90 font-medium">{getUserName(currentImage.uploaded_by)}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{new Date(currentImage.created_at).toLocaleString()}</span>
            </div>
            {currentImage.file_size && (
              <span>{(currentImage.file_size / 1024).toFixed(1)} KB</span>
            )}
            {currentImage.reviewed_by && (
              <div className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Reviewed by: <span className="text-white/90 font-medium">{getUserName(currentImage.reviewed_by)}</span></span>
              </div>
            )}
          </div>

          {/* Thumbnail Strip */}
          {images.length > 1 && (
            <div className="flex items-center gap-1.5">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  onClick={() => { setCurrentIndex(idx); resetView(); }}
                  className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all ${
                    idx === currentIndex ? 'border-teal-400 ring-2 ring-teal-400/30' : 'border-white/20 hover:border-white/50'
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {currentImage.review_notes && (
          <div className="mt-2 p-2 bg-white/5 rounded-lg">
            <p className="text-xs text-white/70">
              <span className="font-medium text-white/90">Review Notes:</span> {currentImage.review_notes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default EarImageViewer;
