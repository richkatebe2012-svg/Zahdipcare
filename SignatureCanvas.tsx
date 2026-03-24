import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Eraser, RotateCcw, Pen, Type, Minus, Plus, Maximize2, Minimize2, Undo2, Hand } from 'lucide-react';

interface SignatureCanvasProps {
  onSignatureChange?: (dataUrl: string | null) => void;
  initialSignature?: string | null;
  width?: number;
  height?: number;
  penColor?: string;
  penWidth?: number;
  readOnly?: boolean;
  className?: string;
  showToolbar?: boolean;
  compact?: boolean;
  allowFullscreen?: boolean;
}

interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

interface Stroke {
  points: StrokePoint[];
  color: string;
  width: number;
}

const SignatureCanvas: React.FC<SignatureCanvasProps> = ({
  onSignatureChange,
  initialSignature = null,
  width = 500,
  height = 200,
  penColor = '#1a1a2e',
  penWidth: initialPenWidth = 2.5,
  readOnly = false,
  className = '',
  showToolbar = true,
  compact = false,
  allowFullscreen = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typedName, setTypedName] = useState('');
  const [currentPenWidth, setCurrentPenWidth] = useState(initialPenWidth);
  const [canvasSize, setCanvasSize] = useState({ width, height });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const lastPoint = useRef<StrokePoint | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentStrokeRef = useRef<StrokePoint[]>([]);
  const animFrameRef = useRef<number | null>(null);

  // Detect touch device
  useEffect(() => {
    const checkTouch = () => {
      setIsTouchDevice(
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
      );
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Responsive canvas sizing
  useEffect(() => {
    const updateSize = () => {
      if (isFullscreen) {
        const padding = 40;
        setCanvasSize({
          width: window.innerWidth - padding * 2,
          height: Math.min(window.innerHeight - 220, 500),
        });
      } else if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const newWidth = Math.min(containerWidth - 4, width);
        const baseHeight = compact ? Math.min(150, height) : height;
        // Taller canvas on touch devices for easier finger signing
        const touchBonus = isTouchDevice && !compact ? 40 : 0;
        setCanvasSize({ width: newWidth, height: baseHeight + touchBonus });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [width, height, compact, isFullscreen, isTouchDevice]);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasSize.width * dpr;
    canvas.height = canvasSize.height * dpr;
    canvas.style.width = `${canvasSize.width}px`;
    canvas.style.height = `${canvasSize.height}px`;
    ctx.scale(dpr, dpr);

    // Fill white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    // Draw signature line
    if (!readOnly) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(40, canvasSize.height - 40);
      ctx.lineTo(canvasSize.width - 40, canvasSize.height - 40);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.fillText('Sign here', 40, canvasSize.height - 24);
    }

    // Redraw existing strokes
    if (strokesRef.current.length > 0) {
      redrawStrokes(ctx);
    }

    // Load initial signature if provided
    if (initialSignature && strokesRef.current.length === 0) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvasSize.width, canvasSize.height);
        setHasContent(true);
      };
      img.src = initialSignature;
    }
  }, [canvasSize, initialSignature, readOnly]);

  // Prevent scrolling on canvas touch
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || readOnly) return;

    const preventScroll = (e: TouchEvent) => {
      if (e.target === canvas) {
        e.preventDefault();
      }
    };

    // Use passive: false to allow preventDefault
    canvas.addEventListener('touchstart', preventScroll, { passive: false });
    canvas.addEventListener('touchmove', preventScroll, { passive: false });
    canvas.addEventListener('touchend', preventScroll, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', preventScroll);
      canvas.removeEventListener('touchmove', preventScroll);
      canvas.removeEventListener('touchend', preventScroll);
    };
  }, [readOnly, canvasSize]);

  // Lock body scroll when in fullscreen
  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isFullscreen]);

  const redrawStrokes = useCallback((ctx: CanvasRenderingContext2D) => {
    strokesRef.current.forEach((stroke) => {
      if (stroke.points.length < 2) return;
      ctx.strokeStyle = stroke.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 1; i < stroke.points.length; i++) {
        const prev = stroke.points[i - 1];
        const curr = stroke.points[i];
        // Pressure-based width
        const pressure = curr.pressure || 0.5;
        ctx.lineWidth = stroke.width * (0.4 + pressure * 1.2);

        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);

        if (i < stroke.points.length - 1) {
          const next = stroke.points[i + 1];
          const midX = (curr.x + next.x) / 2;
          const midY = (curr.y + next.y) / 2;
          ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
        } else {
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.stroke();
      }
    });
  }, []);

  const getCanvasPoint = useCallback((e: React.MouseEvent | React.TouchEvent): StrokePoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, pressure: 0.5, timestamp: Date.now() };
    const rect = canvas.getBoundingClientRect();

    let clientX: number, clientY: number;
    let pressure = 0.5;

    if ('touches' in e) {
      // Only use first touch (palm rejection - ignore multi-touch)
      if (e.touches.length > 1) {
        return { x: -1, y: -1, pressure: 0, timestamp: Date.now() };
      }
      const touch = e.touches[0];
      clientX = touch.clientX;
      clientY = touch.clientY;
      // Get pressure from touch event (0-1 range, supported on many devices)
      pressure = touch.force > 0 ? touch.force : 0.5;
      // Normalize pressure for a natural feel
      pressure = Math.max(0.2, Math.min(1.0, pressure));
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
      // Check for pointer pressure (stylus support)
      if ('pressure' in e.nativeEvent) {
        const pe = e.nativeEvent as PointerEvent;
        pressure = pe.pressure > 0 ? pe.pressure : 0.5;
      }
    }

    // Scale coordinates to account for CSS vs canvas pixel ratio
    const scaleX = canvasSize.width / rect.width;
    const scaleY = canvasSize.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pressure,
      timestamp: Date.now(),
    };
  }, [canvasSize]);

  const startDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (readOnly || mode !== 'draw') return;
    e.preventDefault();

    // Palm rejection: ignore multi-touch
    if ('touches' in e && e.touches.length > 1) return;

    const point = getCanvasPoint(e);
    if (point.x < 0) return; // Invalid point from multi-touch

    lastPoint.current = point;
    currentStrokeRef.current = [point];
    setIsDrawing(true);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    // Draw a dot for single tap
    const dotSize = currentPenWidth * (0.4 + point.pressure * 1.2);
    ctx.fillStyle = penColor;
    ctx.beginPath();
    ctx.arc(point.x, point.y, dotSize / 2, 0, Math.PI * 2);
    ctx.fill();
  }, [readOnly, mode, getCanvasPoint, penColor, currentPenWidth]);

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || readOnly || mode !== 'draw') return;
    e.preventDefault();

    // Palm rejection
    if ('touches' in e && e.touches.length > 1) {
      stopDrawing();
      return;
    }

    const point = getCanvasPoint(e);
    if (point.x < 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !lastPoint.current) return;

    // Velocity-based smoothing: skip points that are too close
    const dx = point.x - lastPoint.current.x;
    const dy = point.y - lastPoint.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return;

    // Pressure-responsive line width
    const pressure = point.pressure;
    const lineWidth = currentPenWidth * (0.4 + pressure * 1.2);

    // Velocity-based thinning for natural feel
    const timeDelta = point.timestamp - lastPoint.current.timestamp;
    const velocity = timeDelta > 0 ? dist / timeDelta : 0;
    const velocityFactor = Math.max(0.5, 1 - velocity * 0.3);
    const finalWidth = lineWidth * velocityFactor;

    ctx.strokeStyle = penColor;
    ctx.lineWidth = finalWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Smooth curve drawing using quadratic bezier
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);

    const midX = (lastPoint.current.x + point.x) / 2;
    const midY = (lastPoint.current.y + point.y) / 2;
    ctx.quadraticCurveTo(lastPoint.current.x, lastPoint.current.y, midX, midY);
    ctx.stroke();

    currentStrokeRef.current.push(point);
    lastPoint.current = point;
    if (!hasContent) setHasContent(true);
  }, [isDrawing, readOnly, mode, getCanvasPoint, penColor, currentPenWidth, hasContent]);

  const stopDrawing = useCallback(() => {
    if (isDrawing) {
      // Save the completed stroke
      if (currentStrokeRef.current.length > 0) {
        strokesRef.current.push({
          points: [...currentStrokeRef.current],
          color: penColor,
          width: currentPenWidth,
        });
      }
      currentStrokeRef.current = [];
      setIsDrawing(false);
      lastPoint.current = null;

      // Emit signature data
      if (canvasRef.current && onSignatureChange) {
        onSignatureChange(canvasRef.current.toDataURL('image/png'));
      }
    }
  }, [isDrawing, onSignatureChange, penColor, currentPenWidth]);

  const handleUndo = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas!.width, canvas!.height);
    ctx.scale(dpr, dpr);

    // Redraw background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    // Redraw signature line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(40, canvasSize.height - 40);
    ctx.lineTo(canvasSize.width - 40, canvasSize.height - 40);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText('Sign here', 40, canvasSize.height - 24);

    // Redraw remaining strokes
    redrawStrokes(ctx);

    const stillHasContent = strokesRef.current.length > 0;
    setHasContent(stillHasContent);

    if (onSignatureChange) {
      onSignatureChange(stillHasContent ? canvasRef.current!.toDataURL('image/png') : null);
    }
  }, [canvasSize, onSignatureChange, redrawStrokes]);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas!.width, canvas!.height);
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(40, canvasSize.height - 40);
    ctx.lineTo(canvasSize.width - 40, canvasSize.height - 40);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText('Sign here', 40, canvasSize.height - 24);

    strokesRef.current = [];
    currentStrokeRef.current = [];
    setHasContent(false);
    setTypedName('');
    if (onSignatureChange) onSignatureChange(null);
  }, [canvasSize, onSignatureChange]);

  // Render typed signature
  const renderTypedSignature = useCallback((name: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !name.trim()) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas!.width, canvas!.height);
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(40, canvasSize.height - 40);
    ctx.lineTo(canvasSize.width - 40, canvasSize.height - 40);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = penColor;
    ctx.font = `italic ${compact ? 28 : isFullscreen ? 48 : 36}px "Georgia", "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvasSize.width / 2, canvasSize.height / 2 - 10);

    setHasContent(true);
    if (onSignatureChange) {
      onSignatureChange(canvas!.toDataURL('image/png'));
    }
  }, [canvasSize, penColor, onSignatureChange, compact, isFullscreen]);

  useEffect(() => {
    if (mode === 'type' && typedName) {
      renderTypedSignature(typedName);
    }
  }, [typedName, mode, renderTypedSignature]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => !prev);
  }, []);

  if (readOnly && initialSignature) {
    return (
      <div className={`inline-block ${className}`}>
        <img
          src={initialSignature}
          alt="Digital Signature"
          className="max-h-16 object-contain"
          style={{ imageRendering: 'auto' }}
        />
      </div>
    );
  }

  const toolbarButtonClass = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
      isTouchDevice ? 'min-h-[44px] min-w-[44px]' : 'py-1.5'
    } ${
      active
        ? 'bg-teal-100 text-teal-700 shadow-sm'
        : 'text-slate-500 hover:bg-slate-100'
    }`;

  const renderCanvas = () => (
    <div className={`relative rounded-xl border-2 overflow-hidden ${
      readOnly
        ? 'border-slate-200'
        : isDrawing
          ? 'border-teal-400 shadow-lg ring-2 ring-teal-100'
          : 'border-slate-200 hover:border-slate-300'
    } transition-all bg-white`}>
      <canvas
        ref={canvasRef}
        className={`block w-full ${
          readOnly ? '' : mode === 'draw' ? 'cursor-crosshair' : 'cursor-default'
        }`}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
        onTouchCancel={stopDrawing}
        style={{
          touchAction: 'none',
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
        } as React.CSSProperties}
      />
      {/* Placeholder overlay */}
      {!hasContent && !readOnly && mode === 'draw' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            {isTouchDevice ? (
              <>
                <Hand className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                <p className="text-sm text-slate-300 font-medium">Use your finger to sign</p>
                <p className="text-xs text-slate-200 mt-1">Touch and drag on the pad below</p>
              </>
            ) : (
              <>
                <Pen className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                <p className="text-sm text-slate-300 font-medium">Draw your signature</p>
                <p className="text-xs text-slate-200">Use mouse, stylus, or finger</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Touch active indicator */}
      {isDrawing && isTouchDevice && (
        <div className="absolute top-2 right-2 pointer-events-none">
          <div className="flex items-center gap-1.5 bg-teal-600/90 text-white px-2.5 py-1 rounded-full text-[10px] font-medium backdrop-blur-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            Signing...
          </div>
        </div>
      )}
    </div>
  );

  // Full-screen signature pad
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 bg-white z-[200] flex flex-col">
        {/* Fullscreen header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Pen className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Signature Pad</h3>
              <p className="text-xs text-slate-500">
                {isTouchDevice ? 'Use your finger to sign on the pad below' : 'Draw your signature below'}
              </p>
            </div>
          </div>
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-2.5 rounded-xl font-medium text-sm transition-colors min-h-[44px]"
          >
            <Minimize2 className="w-4 h-4" />
            Exit Fullscreen
          </button>
        </div>

        {/* Fullscreen toolbar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-white flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setMode('draw'); clearCanvas(); }}
              className={toolbarButtonClass(mode === 'draw')}
            >
              <Pen className="w-4 h-4" /> Draw
            </button>
            <button
              onClick={() => { setMode('type'); clearCanvas(); }}
              className={toolbarButtonClass(mode === 'type')}
            >
              <Type className="w-4 h-4" /> Type
            </button>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'draw' && (
              <>
                <div className="flex items-center gap-1.5 bg-slate-50 rounded-xl px-3 py-2">
                  <button
                    onClick={() => setCurrentPenWidth(Math.max(1, currentPenWidth - 0.5))}
                    className="text-slate-400 hover:text-slate-600 p-1 min-w-[32px] min-h-[32px] flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="w-10 flex items-center justify-center">
                    <div
                      className="rounded-full bg-slate-800"
                      style={{ width: currentPenWidth * 3, height: currentPenWidth * 3 }}
                    />
                  </div>
                  <button
                    onClick={() => setCurrentPenWidth(Math.min(6, currentPenWidth + 0.5))}
                    className="text-slate-400 hover:text-slate-600 p-1 min-w-[32px] min-h-[32px] flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={handleUndo}
                  disabled={strokesRef.current.length === 0}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all min-h-[44px] ${
                    strokesRef.current.length > 0
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-300 cursor-not-allowed'
                  }`}
                >
                  <Undo2 className="w-4 h-4" /> Undo
                </button>
              </>
            )}

            <button
              onClick={clearCanvas}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all min-h-[44px]"
              disabled={!hasContent}
            >
              <RotateCcw className="w-4 h-4" /> Clear
            </button>
          </div>
        </div>

        {/* Type input in fullscreen */}
        {mode === 'type' && (
          <div className="px-4 py-3 bg-white border-b border-slate-100">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Type your full name..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-base"
              autoFocus
            />
          </div>
        )}

        {/* Fullscreen canvas area */}
        <div className="flex-1 flex items-center justify-center p-4 bg-slate-50" ref={containerRef}>
          {renderCanvas()}
        </div>

        {/* Fullscreen footer hint */}
        <div className="px-4 py-3 bg-white border-t border-slate-200 text-center">
          {isTouchDevice ? (
            <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
              <Hand className="w-4 h-4 text-teal-500" />
              <span>Touch the pad with your finger and drag to sign</span>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Use your mouse, stylus, or finger to draw your signature
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`w-full ${className}`}>
      {/* Touch device hint banner */}
      {isTouchDevice && !readOnly && mode === 'draw' && showToolbar && (
        <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-xl bg-teal-50 border border-teal-100">
          <Hand className="w-4 h-4 text-teal-600 flex-shrink-0" />
          <p className="text-xs text-teal-700 flex-1">
            <span className="font-medium">Finger signing enabled.</span> Touch the pad below and drag to sign.
          </p>
          {allowFullscreen && (
            <button
              onClick={toggleFullscreen}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors min-h-[36px] flex-shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Full Screen
            </button>
          )}
        </div>
      )}

      {/* Toolbar */}
      {showToolbar && !readOnly && (
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <div className="flex items-center gap-1">
            <button
              onClick={() => { setMode('draw'); clearCanvas(); }}
              className={toolbarButtonClass(mode === 'draw')}
            >
              <Pen className="w-3.5 h-3.5" /> Draw
            </button>
            <button
              onClick={() => { setMode('type'); clearCanvas(); }}
              className={toolbarButtonClass(mode === 'type')}
            >
              <Type className="w-3.5 h-3.5" /> Type
            </button>
          </div>

          <div className="flex items-center gap-1">
            {mode === 'draw' && (
              <>
                <div className={`flex items-center gap-1 mr-1 bg-slate-50 rounded-xl px-2 ${isTouchDevice ? 'py-1.5' : 'py-1'}`}>
                  <button
                    onClick={() => setCurrentPenWidth(Math.max(1, currentPenWidth - 0.5))}
                    className={`text-slate-400 hover:text-slate-600 ${isTouchDevice ? 'p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center' : 'p-0.5'}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <div className="w-8 flex items-center justify-center">
                    <div
                      className="rounded-full bg-slate-800"
                      style={{ width: currentPenWidth * 2, height: currentPenWidth * 2 }}
                    />
                  </div>
                  <button
                    onClick={() => setCurrentPenWidth(Math.min(6, currentPenWidth + 0.5))}
                    className={`text-slate-400 hover:text-slate-600 ${isTouchDevice ? 'p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center' : 'p-0.5'}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <button
                  onClick={handleUndo}
                  disabled={strokesRef.current.length === 0}
                  className={`flex items-center gap-1 px-2 rounded-xl text-xs font-medium transition-all ${
                    isTouchDevice ? 'py-2 min-h-[44px]' : 'py-1.5'
                  } ${
                    strokesRef.current.length > 0
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-300 cursor-not-allowed'
                  }`}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {allowFullscreen && !isTouchDevice && (
              <button
                onClick={toggleFullscreen}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-100 transition-all"
                title="Open fullscreen signature pad"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={clearCanvas}
              className={`flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all ${
                isTouchDevice ? 'py-2 min-h-[44px]' : 'py-1.5'
              }`}
              disabled={!hasContent}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        </div>
      )}

      {/* Type input */}
      {mode === 'type' && !readOnly && (
        <div className="mb-2">
          <input
            type="text"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Type your full name..."
            className={`w-full px-4 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm ${
              isTouchDevice ? 'py-3 text-base' : 'py-2.5'
            }`}
          />
        </div>
      )}

      {/* Canvas */}
      {renderCanvas()}
    </div>
  );
};

export default SignatureCanvas;
