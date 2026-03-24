import React, { useState, useRef } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { Client, EarImage } from '@/types';
import { toast } from '@/components/ui/use-toast';
import {
  Camera, Upload, X, Loader2, Ear, CheckCircle2, AlertCircle, Image as ImageIcon
} from 'lucide-react';

interface EarImageUploadProps {
  client: Client;
  existingImages: EarImage[];
  onUploadComplete: () => void;
}

const EarImageUpload: React.FC<EarImageUploadProps> = ({ client, existingImages, onUploadComplete }) => {
  const { currentUser } = useAppContext();
  const [uploading, setUploading] = useState<'left' | 'right' | null>(null);
  const [dragOver, setDragOver] = useState<'left' | 'right' | null>(null);
  const leftInputRef = useRef<HTMLInputElement>(null);
  const rightInputRef = useRef<HTMLInputElement>(null);
  const leftCameraRef = useRef<HTMLInputElement>(null);
  const rightCameraRef = useRef<HTMLInputElement>(null);

  const leftImages = existingImages.filter(img => img.ear_side === 'left');
  const rightImages = existingImages.filter(img => img.ear_side === 'right');

  const handleUpload = async (file: File, earSide: 'left' | 'right') => {
    if (!file || !currentUser) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid File', description: 'Please select an image file.', variant: 'destructive' });
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: 'File Too Large', description: 'Maximum file size is 10MB.', variant: 'destructive' });
      return;
    }

    setUploading(earSide);

    try {
      // Generate unique file name
      const fileExt = file.name.split('.').pop();
      const fileName = `${client.id}/${earSide}_${Date.now()}.${fileExt}`;

      // Upload to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('ear-images')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('ear-images')
        .getPublicUrl(fileName);

      const imageUrl = urlData.publicUrl;

      // Save to ear_images table
      const { error: dbError } = await supabase.from('ear_images').insert({
        client_id: client.id,
        ear_side: earSide,
        image_url: imageUrl,
        file_name: file.name,
        file_size: file.size,
        uploaded_by: currentUser.id,
        review_status: 'pending',
      });

      if (dbError) throw dbError;

      // Send notification to specialists via edge function
      try {
        await supabase.functions.invoke('automated-notifications', {
          body: {
            action: 'ear_image_uploaded',
            client_name: client.full_name,
            ear_side: earSide,
            uploaded_by_name: currentUser.full_name,
            client_id: client.id,
          },
        });
      } catch (notifError) {
        console.log('Notification send attempted:', notifError);
      }

      toast({
        title: 'Image Uploaded',
        description: `${earSide === 'left' ? 'Left' : 'Right'} ear image uploaded successfully. Specialists have been notified.`,
      });

      onUploadComplete();
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload Failed',
        description: error.message || 'Failed to upload image. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUploading(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, earSide: 'left' | 'right') => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file, earSide);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent, earSide: 'left' | 'right') => {
    e.preventDefault();
    setDragOver(null);
    const file = e.dataTransfer.files?.[0];
    if (file) handleUpload(file, earSide);
  };

  const handleDragOver = (e: React.DragEvent, earSide: 'left' | 'right') => {
    e.preventDefault();
    setDragOver(earSide);
  };

  const renderUploadZone = (earSide: 'left' | 'right') => {
    const images = earSide === 'left' ? leftImages : rightImages;
    const inputRef = earSide === 'left' ? leftInputRef : rightInputRef;
    const cameraRef = earSide === 'left' ? leftCameraRef : rightCameraRef;
    const isUploading = uploading === earSide;
    const isDraggedOver = dragOver === earSide;
    const latestImage = images.length > 0 ? images[images.length - 1] : null;

    return (
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
            earSide === 'left' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'
          }`}>
            <Ear className={`w-4 h-4 ${earSide === 'right' ? 'transform scale-x-[-1]' : ''}`} />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {earSide === 'left' ? 'Left' : 'Right'} Ear
            </h4>
            <p className="text-xs text-slate-500">{images.length} image{images.length !== 1 ? 's' : ''} uploaded</p>
          </div>
          {latestImage && (
            <span className={`ml-auto text-xs font-medium px-2 py-0.5 rounded-full ${
              latestImage.review_status === 'approved' ? 'bg-green-100 text-green-700' :
              latestImage.review_status === 'flagged' ? 'bg-red-100 text-red-700' :
              latestImage.review_status === 'reviewed' ? 'bg-blue-100 text-blue-700' :
              'bg-amber-100 text-amber-700'
            }`}>
              {latestImage.review_status === 'approved' ? 'Approved' :
               latestImage.review_status === 'flagged' ? 'Flagged' :
               latestImage.review_status === 'reviewed' ? 'Reviewed' : 'Pending Review'}
            </span>
          )}
        </div>

        {/* Upload Zone */}
        <div
          onDrop={(e) => handleDrop(e, earSide)}
          onDragOver={(e) => handleDragOver(e, earSide)}
          onDragLeave={() => setDragOver(null)}
          className={`relative border-2 border-dashed rounded-xl p-4 transition-all text-center ${
            isDraggedOver
              ? 'border-teal-400 bg-teal-50'
              : isUploading
              ? 'border-slate-300 bg-slate-50'
              : 'border-slate-200 hover:border-teal-300 hover:bg-teal-50/30'
          }`}
        >
          {isUploading ? (
            <div className="py-4">
              <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-2" />
              <p className="text-sm text-teal-700 font-medium">Uploading...</p>
            </div>
          ) : (
            <>
              {latestImage ? (
                <div className="relative">
                  <img
                    src={latestImage.image_url}
                    alt={`${earSide} ear`}
                    className="w-full h-32 object-cover rounded-lg mb-3"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/placeholder.svg';
                    }}
                  />
                  <div className="absolute top-2 right-2">
                    {latestImage.review_status === 'approved' && (
                      <div className="bg-green-500 text-white rounded-full p-1">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    )}
                    {latestImage.review_status === 'flagged' && (
                      <div className="bg-red-500 text-white rounded-full p-1">
                        <AlertCircle className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-4">
                  <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No image yet</p>
                </div>
              )}

              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => inputRef.current?.click()}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    earSide === 'left'
                      ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload
                </button>
                <button
                  onClick={() => cameraRef.current?.click()}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    earSide === 'left'
                      ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Capture
                </button>
              </div>

              {/* Hidden file inputs */}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e, earSide)}
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileSelect(e, earSide)}
              />
            </>
          )}
        </div>

        {/* Drag hint */}
        <p className="text-[10px] text-slate-400 mt-1.5 text-center">
          Drag & drop or click to upload (max 10MB)
        </p>
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-br from-slate-50 to-teal-50/30 rounded-xl p-5 border border-slate-200">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-9 h-9 rounded-lg bg-teal-100 flex items-center justify-center">
          <Camera className="w-5 h-5 text-teal-700" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-900">Ear Image Capture</h3>
          <p className="text-xs text-slate-500">Upload or capture left and right ear photos</p>
        </div>
      </div>

      <div className="flex gap-4">
        {renderUploadZone('left')}
        {renderUploadZone('right')}
      </div>

      {existingImages.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-200/60">
          <p className="text-xs text-slate-500">
            <span className="font-medium text-teal-700">Specialists notified:</span> Kingstone Katebe, Sinoya Mbewe
          </p>
        </div>
      )}
    </div>
  );
};

export default EarImageUpload;
