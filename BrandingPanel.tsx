import React, { useState, useRef, useCallback } from 'react';
import { useLogoContext } from '@/contexts/LogoContext';
import { toast } from '@/components/ui/use-toast';
import {
  Upload, Link2, RotateCcw, Check, Image as ImageIcon,
  Trash2, Eye, Download, AlertCircle, Palette, Monitor,
  Smartphone, X, Loader2
} from 'lucide-react';

const BrandingPanel: React.FC = () => {
  const { logoUrl, setLogoUrl, resetLogo, isDefault, defaultLogoUrl, savingLogo } = useLogoContext();
  const [activeMethod, setActiveMethod] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewContext, setPreviewContext] = useState<'sidebar' | 'login' | 'mobile'>('sidebar');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp', 'image/gif'];

  const processFile = useCallback((file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast({
        title: 'Invalid File Type',
        description: 'Please upload a PNG, JPG, SVG, WebP, or GIF image.',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        title: 'File Too Large',
        description: 'Logo image must be under 5MB.',
        variant: 'destructive',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setPreviewUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    // Reset input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleUrlSubmit = () => {
    setUrlError('');
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlError('Please enter a URL');
      return;
    }

    try {
      new URL(trimmed);
    } catch {
      setUrlError('Please enter a valid URL');
      return;
    }

    // Test if the URL loads as an image
    const img = new window.Image();
    img.onload = () => {
      setPreviewUrl(trimmed);
      setUrlError('');
    };
    img.onerror = () => {
      setUrlError('Could not load image from this URL. Please check the link.');
    };
    img.src = trimmed;
  };

  const handleApplyLogo = () => {
    if (previewUrl) {
      setLogoUrl(previewUrl);
      setPreviewUrl(null);
      setUrlInput('');
      toast({
        title: 'Logo Updated',
        description: 'The ZAHDIP logo has been updated across the application.',
      });
    }
  };

  const handleCancelPreview = () => {
    setPreviewUrl(null);
    setUrlInput('');
    setUrlError('');
  };

  const handleResetLogo = () => {
    resetLogo();
    setPreviewUrl(null);
    setUrlInput('');
    toast({
      title: 'Logo Reset',
      description: 'The logo has been reset to the default ZAHDIP logo.',
    });
  };

  const displayLogo = previewUrl || logoUrl;

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-2xl border border-teal-200 p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center flex-shrink-0">
            <Palette className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-teal-800">Organization Branding</h3>
            <p className="text-xs text-teal-600 mt-1 leading-relaxed">
              Upload or link the ZAHDIP logo. It will appear in the sidebar, login screen, mobile header, and all exported documents. 
              Recommended size: 256x256px or larger. Supported formats: PNG, JPG, SVG, WebP, GIF.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Current Logo Display */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-500" />
            Current Logo
          </h4>
          
          <div className="flex flex-col items-center gap-4">
            {/* Logo Preview */}
            <div className="relative group">
              <div className="w-40 h-40 rounded-2xl overflow-hidden border-2 border-slate-200 bg-white shadow-sm flex items-center justify-center p-2">
                <img
                  src={displayLogo}
                  alt="ZAHDIP Logo"
                  className="max-w-full max-h-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = defaultLogoUrl;
                  }}
                />
              </div>
              {previewUrl && (
                <div className="absolute -top-2 -right-2 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  PREVIEW
                </div>
              )}
              <button
                onClick={() => setShowPreviewModal(true)}
                className="absolute inset-0 bg-black/0 group-hover:bg-black/10 rounded-2xl transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"
              >
                <Eye className="w-6 h-6 text-white drop-shadow-lg" />
              </button>
            </div>

            {/* Status */}
            <div className="text-center">
              {previewUrl ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200">
                  <AlertCircle className="w-3 h-3" />
                  Unsaved Preview
                </span>
              ) : isDefault ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
                  Default Logo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-600 bg-green-50 px-3 py-1.5 rounded-full border border-green-200">
                  <Check className="w-3 h-3" />
                  Custom Logo
                </span>
              )}
            </div>

            {/* Action Buttons */}
            {previewUrl ? (
              <div className="flex gap-2 w-full">
                <button
                  onClick={handleApplyLogo}
                  disabled={savingLogo}
                  className="flex-1 flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {savingLogo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Apply
                </button>
                <button
                  onClick={handleCancelPreview}
                  className="flex items-center justify-center gap-2 border border-slate-300 text-slate-600 hover:bg-slate-50 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : !isDefault ? (
              <button
                onClick={handleResetLogo}
                className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors font-medium"
              >
                <RotateCcw className="w-4 h-4" />
                Reset to Default
              </button>
            ) : null}
          </div>
        </div>

        {/* Upload / URL Section */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-900 mb-4">Change Logo</h4>

          {/* Method Toggle */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-5 w-fit">
            <button
              onClick={() => setActiveMethod('upload')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeMethod === 'upload' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Upload className="w-4 h-4" /> Upload File
            </button>
            <button
              onClick={() => setActiveMethod('url')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeMethod === 'url' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Link2 className="w-4 h-4" /> Image URL
            </button>
          </div>

          {activeMethod === 'upload' ? (
            <div>
              {/* Drag & Drop Zone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-teal-400 bg-teal-50'
                    : 'border-slate-300 hover:border-teal-400 hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp,image/gif"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-3">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-colors ${
                    isDragging ? 'bg-teal-100' : 'bg-slate-100'
                  }`}>
                    <Upload className={`w-8 h-8 ${isDragging ? 'text-teal-600' : 'text-slate-400'}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700">
                      {isDragging ? 'Drop your logo here' : 'Drag & drop your logo here'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      or <span className="text-teal-600 font-medium">click to browse</span>
                    </p>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    PNG, JPG, SVG, WebP, GIF — Max 5MB
                  </p>
                </div>
              </div>

              {/* File Tips */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { tip: 'Square format (1:1)', desc: 'Best for all placements' },
                  { tip: 'Transparent background', desc: 'PNG or SVG preferred' },
                  { tip: 'Min 256×256px', desc: 'For crisp display' },
                ].map((item) => (
                  <div key={item.tip} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <p className="text-xs font-medium text-slate-700">{item.tip}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Image URL</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => { setUrlInput(e.target.value); setUrlError(''); }}
                    placeholder="https://example.com/logo.png"
                    className={`flex-1 px-4 py-3 rounded-xl border ${
                      urlError ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-slate-300 focus:ring-teal-500 focus:border-teal-500'
                    } outline-none transition-all text-sm text-slate-900 placeholder:text-slate-400`}
                    onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                  />
                  <button
                    onClick={handleUrlSubmit}
                    className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-3 rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    Preview
                  </button>
                </div>
                {urlError && (
                  <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {urlError}
                  </p>
                )}
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-amber-800">URL Requirements</p>
                    <ul className="text-[11px] text-amber-700 mt-1 space-y-0.5 list-disc list-inside">
                      <li>Must be a direct link to an image file</li>
                      <li>URL must be publicly accessible (no auth required)</li>
                      <li>HTTPS recommended for security</li>
                      <li>Supported: PNG, JPG, SVG, WebP, GIF</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-500" />
            Live Preview
          </h4>
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
            {[
              { id: 'sidebar' as const, label: 'Sidebar', icon: <Monitor className="w-3.5 h-3.5" /> },
              { id: 'login' as const, label: 'Login', icon: <Eye className="w-3.5 h-3.5" /> },
              { id: 'mobile' as const, label: 'Mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
            ].map((ctx) => (
              <button
                key={ctx.id}
                onClick={() => setPreviewContext(ctx.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  previewContext === ctx.id ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {ctx.icon} {ctx.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sidebar Preview */}
        {previewContext === 'sidebar' && (
          <div className="bg-slate-50 rounded-xl p-6 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mb-3">Sidebar Header Preview</p>
            <div className="bg-white rounded-xl border border-slate-200 p-4 w-64 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 shadow-sm border border-slate-100 bg-white flex items-center justify-center p-0.5">
                  <img src={displayLogo} alt="ZAHDIP" className="max-w-full max-h-full object-contain" onError={(e) => { (e.target as HTMLImageElement).src = defaultLogoUrl; }} />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-lg font-bold text-teal-800 leading-tight">ZAHDIP</h1>
                  <p className="text-[10px] text-teal-600 truncate">Smart Hear Care v11.0</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Login Preview */}
        {previewContext === 'login' && (
          <div className="bg-slate-50 rounded-xl p-6 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mb-3">Login Screen Preview</p>
            <div className="flex gap-4">
              {/* Desktop login hero */}
              <div className="bg-gradient-to-br from-teal-800 to-cyan-900 rounded-xl p-5 w-64 text-white">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-white/30 bg-white/10 flex items-center justify-center p-1">
                    <img src={displayLogo} alt="ZAHDIP" className="max-w-full max-h-full object-contain" onError={(e) => { (e.target as HTMLImageElement).src = defaultLogoUrl; }} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold tracking-tight">ZAHDIP</h2>
                    <p className="text-[10px] text-teal-200 opacity-80">Smart Hear Care v11.0</p>
                  </div>
                </div>
                <p className="text-sm font-semibold">Smart Hearing.</p>
                <p className="text-sm font-semibold text-amber-400">Changing Lives.</p>
              </div>
              {/* Mobile login header */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 w-56">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden shadow-lg border border-slate-100 bg-white flex items-center justify-center p-1">
                    <img src={displayLogo} alt="ZAHDIP" className="max-w-full max-h-full object-contain" onError={(e) => { (e.target as HTMLImageElement).src = defaultLogoUrl; }} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-teal-800">ZAHDIP</h2>
                    <p className="text-[10px] text-teal-600">Smart Hearing. Changing Lives.</p>
                  </div>
                </div>
                <div className="bg-slate-100 rounded-lg h-8 w-full" />
                <div className="bg-slate-100 rounded-lg h-8 w-full mt-2" />
              </div>
            </div>
          </div>
        )}

        {/* Mobile Preview */}
        {previewContext === 'mobile' && (
          <div className="bg-slate-50 rounded-xl p-6 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mb-3">Mobile Header Preview</p>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm max-w-sm">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-100 bg-white flex items-center justify-center p-0.5">
                    <img src={displayLogo} alt="ZAHDIP" className="max-w-full max-h-full object-contain" onError={(e) => { (e.target as HTMLImageElement).src = defaultLogoUrl; }} />
                  </div>
                  <span className="text-sm font-bold text-teal-800">ZAHDIP</span>
                </div>
                <div className="flex gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100" />
                  <div className="w-8 h-8 rounded-full bg-teal-100" />
                </div>
              </div>
              <div className="p-4 space-y-2">
                <div className="bg-slate-100 rounded-lg h-6 w-3/4" />
                <div className="bg-slate-100 rounded-lg h-4 w-1/2" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Logo History / Info */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Logo Placement Summary</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { location: 'Sidebar Header', desc: 'Main navigation panel', size: '40×40px', icon: <Monitor className="w-4 h-4" /> },
            { location: 'Login Screen', desc: 'Desktop hero & mobile header', size: '48×48px / 56×56px', icon: <Eye className="w-4 h-4" /> },
            { location: 'Mobile Top Bar', desc: 'Compact header display', size: '32×32px', icon: <Smartphone className="w-4 h-4" /> },
            { location: 'Exported PDFs', desc: 'Prescriptions & reports', size: 'Auto-scaled', icon: <Download className="w-4 h-4" /> },
          ].map((item) => (
            <div key={item.location} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex items-center gap-2 mb-2 text-slate-500">
                {item.icon}
                <span className="text-xs font-semibold text-slate-700">{item.location}</span>
              </div>
              <p className="text-[11px] text-slate-500">{item.desc}</p>
              <p className="text-[10px] text-slate-400 mt-1">Rendered at: {item.size}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Modal */}
      {showPreviewModal && (
        <>
          <div className="fixed inset-0 bg-black/60 z-50" onClick={() => setShowPreviewModal(false)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 relative">
              <button
                onClick={() => setShowPreviewModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Logo Full Preview</h3>
              <div className="bg-slate-50 rounded-xl p-8 flex items-center justify-center border border-slate-200">
                <img
                  src={displayLogo}
                  alt="ZAHDIP Logo"
                  className="max-w-full max-h-80 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).src = defaultLogoUrl; }}
                />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">
                    {isDefault && !previewUrl ? 'Default ZAHDIP Logo' : previewUrl ? 'Preview (unsaved)' : 'Custom Logo'}
                  </p>
                </div>
                {previewUrl && (
                  <button
                    onClick={() => { handleApplyLogo(); setShowPreviewModal(false); }}
                    className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    Apply Logo
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default BrandingPanel;
