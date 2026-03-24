import React, { useEffect, useState } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import type { EarImage, Client } from '@/types';
import { toast } from '@/components/ui/use-toast';
import EarImageViewer from '@/components/ear-images/EarImageViewer';
import {
  Ear, Search, Filter, Eye, CheckCircle2, AlertTriangle, Clock,
  MessageSquare, ChevronDown, X, Loader2, Image as ImageIcon,
  User as UserIcon, Calendar, FileCheck, Flag, ThumbsUp
} from 'lucide-react';

interface EarImageWithClient extends EarImage {
  client_name?: string;
  uploader_name?: string;
}

const EarImageReviewView: React.FC = () => {
  const { currentUser, allUsers, refreshData } = useAppContext();
  const [images, setImages] = useState<EarImageWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterEarSide, setFilterEarSide] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedImage, setSelectedImage] = useState<EarImageWithClient | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewAction, setReviewAction] = useState<'reviewed' | 'approved' | 'flagged'>('reviewed');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [imagesRes, clientsRes] = await Promise.all([
      supabase.from('ear_images').select('*').order('created_at', { ascending: false }),
      supabase.from('clients').select('id, full_name'),
    ]);

    const clientMap = new Map((clientsRes.data || []).map(c => [c.id, c.full_name]));
    const userMap = new Map(allUsers.map(u => [u.id, u.full_name]));

    const enrichedImages = (imagesRes.data || []).map(img => ({
      ...img,
      client_name: clientMap.get(img.client_id) || 'Unknown Client',
      uploader_name: userMap.get(img.uploaded_by) || 'Unknown',
    }));

    setImages(enrichedImages);
    setClients(clientsRes.data || []);
    setLoading(false);
  };

  const filteredImages = images.filter(img => {
    const matchStatus = filterStatus === 'all' || img.review_status === filterStatus;
    const matchSide = filterEarSide === 'all' || img.ear_side === filterEarSide;
    const matchSearch = !searchQuery ||
      img.client_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      img.uploader_name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSide && matchSearch;
  });

  const pendingCount = images.filter(i => i.review_status === 'pending').length;
  const reviewedCount = images.filter(i => i.review_status === 'reviewed').length;
  const approvedCount = images.filter(i => i.review_status === 'approved').length;
  const flaggedCount = images.filter(i => i.review_status === 'flagged').length;

  const handleReview = async () => {
    if (!selectedImage || !currentUser) return;
    setSubmittingReview(true);

    try {
      const { error } = await supabase
        .from('ear_images')
        .update({
          review_status: reviewAction,
          reviewed_by: currentUser.id,
          review_notes: reviewNotes || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', selectedImage.id);

      if (error) throw error;

      toast({
        title: 'Review Submitted',
        description: `Image ${reviewAction === 'approved' ? 'approved' : reviewAction === 'flagged' ? 'flagged for attention' : 'marked as reviewed'}.`,
      });

      // Notify the uploader
      if (selectedImage.uploaded_by) {
        await supabase.from('notifications').insert({
          user_id: selectedImage.uploaded_by,
          title: `Ear Image ${reviewAction.charAt(0).toUpperCase() + reviewAction.slice(1)}`,
          message: `Your ${selectedImage.ear_side} ear image for ${selectedImage.client_name} has been ${reviewAction} by ${currentUser.full_name}.${reviewNotes ? ` Notes: ${reviewNotes}` : ''}`,
          type: reviewAction === 'flagged' ? 'warning' : 'success',
          is_read: false,
        });
      }

      setShowReviewModal(false);
      setSelectedImage(null);
      setReviewNotes('');
      refreshData();
      loadData();
    } catch (error: any) {
      toast({
        title: 'Review Failed',
        description: error.message || 'Failed to submit review.',
        variant: 'destructive',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const openViewer = (img: EarImageWithClient) => {
    const idx = filteredImages.findIndex(i => i.id === img.id);
    setViewerIndex(idx >= 0 ? idx : 0);
    setViewerOpen(true);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'flagged': return <AlertTriangle className="w-4 h-4 text-red-600" />;
      case 'reviewed': return <Eye className="w-4 h-4 text-blue-600" />;
      default: return <Clock className="w-4 h-4 text-amber-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      reviewed: 'bg-blue-100 text-blue-700',
      approved: 'bg-green-100 text-green-700',
      flagged: 'bg-red-100 text-red-700',
    };
    return styles[status] || styles.pending;
  };

  const canReview = currentUser?.role === 'super_admin' || currentUser?.role === 'audiology_technician';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Ear Image Review Queue</h2>
          <p className="text-slate-500 text-sm">
            {images.length} total images &middot; {pendingCount} pending review
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors"
        >
          <Eye className="w-4 h-4" /> Refresh Queue
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending"
          count={pendingCount}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
          active={filterStatus === 'pending'}
          onClick={() => setFilterStatus(filterStatus === 'pending' ? 'all' : 'pending')}
        />
        <StatCard
          label="Reviewed"
          count={reviewedCount}
          icon={<Eye className="w-5 h-5" />}
          color="blue"
          active={filterStatus === 'reviewed'}
          onClick={() => setFilterStatus(filterStatus === 'reviewed' ? 'all' : 'reviewed')}
        />
        <StatCard
          label="Approved"
          count={approvedCount}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="green"
          active={filterStatus === 'approved'}
          onClick={() => setFilterStatus(filterStatus === 'approved' ? 'all' : 'approved')}
        />
        <StatCard
          label="Flagged"
          count={flaggedCount}
          icon={<AlertTriangle className="w-5 h-5" />}
          color="red"
          active={filterStatus === 'flagged'}
          onClick={() => setFilterStatus(filterStatus === 'flagged' ? 'all' : 'flagged')}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client or uploader name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="approved">Approved</option>
          <option value="flagged">Flagged</option>
        </select>
        <select
          value={filterEarSide}
          onChange={(e) => setFilterEarSide(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm"
        >
          <option value="all">Both Ears</option>
          <option value="left">Left Ear</option>
          <option value="right">Right Ear</option>
        </select>
      </div>

      {/* Image Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="text-center">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
            <p className="mt-3 text-slate-500 text-sm">Loading images...</p>
          </div>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <ImageIcon className="w-16 h-16 text-slate-200 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-700 mb-1">No Images Found</h3>
          <p className="text-slate-500 text-sm">
            {images.length === 0 ? 'No ear images have been uploaded yet.' : 'No images match your current filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredImages.map((img) => (
            <div
              key={img.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all group"
            >
              {/* Image Preview */}
              <div
                className="relative h-48 bg-slate-100 cursor-pointer overflow-hidden"
                onClick={() => openViewer(img)}
              >
                <img
                  src={img.image_url}
                  alt={`${img.ear_side} ear`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    img.ear_side === 'left' ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'
                  }`}>
                    {img.ear_side === 'left' ? 'L' : 'R'} Ear
                  </span>
                </div>
                <div className="absolute top-3 right-3">
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${getStatusBadge(img.review_status)}`}>
                    {img.review_status.charAt(0).toUpperCase() + img.review_status.slice(1)}
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="bg-white/90 backdrop-blur-sm rounded-lg p-2">
                    <Eye className="w-5 h-5 text-slate-700" />
                  </div>
                </div>
              </div>

              {/* Info */}
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-semibold text-slate-900 text-sm">{img.client_name}</h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <UserIcon className="w-3 h-3" />
                      Uploaded by {img.uploader_name}
                    </p>
                  </div>
                  {getStatusIcon(img.review_status)}
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-400 mb-3">
                  <Calendar className="w-3 h-3" />
                  {new Date(img.created_at).toLocaleDateString()} at {new Date(img.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>

                {img.review_notes && (
                  <div className="bg-slate-50 rounded-lg p-2.5 mb-3">
                    <p className="text-xs text-slate-600">
                      <span className="font-medium">Notes:</span> {img.review_notes}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    onClick={() => openViewer(img)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  {canReview && img.review_status === 'pending' && (
                    <button
                      onClick={() => {
                        setSelectedImage(img);
                        setShowReviewModal(true);
                        setReviewNotes('');
                        setReviewAction('reviewed');
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-medium transition-colors"
                    >
                      <FileCheck className="w-3.5 h-3.5" /> Review
                    </button>
                  )}
                  {canReview && (img.review_status === 'reviewed' || img.review_status === 'flagged') && (
                    <button
                      onClick={() => {
                        setSelectedImage(img);
                        setShowReviewModal(true);
                        setReviewNotes('');
                        setReviewAction('approved');
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-green-50 text-green-700 hover:bg-green-100 text-xs font-medium transition-colors"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Modal */}
      {showReviewModal && selectedImage && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowReviewModal(false)}>
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Review Ear Image</h3>
                <button onClick={() => setShowReviewModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Image Preview */}
              <div className="relative rounded-xl overflow-hidden h-48 bg-slate-100">
                <img
                  src={selectedImage.image_url}
                  alt={`${selectedImage.ear_side} ear`}
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                />
                <div className="absolute top-3 left-3">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    selectedImage.ear_side === 'left' ? 'bg-blue-500 text-white' : 'bg-purple-500 text-white'
                  }`}>
                    {selectedImage.ear_side === 'left' ? 'Left' : 'Right'} Ear
                  </span>
                </div>
              </div>

              {/* Client Info */}
              <div className="bg-slate-50 rounded-xl p-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Client</p>
                    <p className="font-medium text-slate-900">{selectedImage.client_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Uploaded By</p>
                    <p className="font-medium text-slate-900">{selectedImage.uploader_name}</p>
                  </div>
                </div>
              </div>

              {/* Review Action */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Review Action</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setReviewAction('reviewed')}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      reviewAction === 'reviewed'
                        ? 'bg-blue-100 text-blue-700 ring-2 ring-blue-400'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Eye className="w-4 h-4" /> Reviewed
                  </button>
                  <button
                    onClick={() => setReviewAction('approved')}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      reviewAction === 'approved'
                        ? 'bg-green-100 text-green-700 ring-2 ring-green-400'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => setReviewAction('flagged')}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      reviewAction === 'flagged'
                        ? 'bg-red-100 text-red-700 ring-2 ring-red-400'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Flag className="w-4 h-4" /> Flag
                  </button>
                </div>
              </div>

              {/* Review Notes */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Review Notes {reviewAction === 'flagged' && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder={reviewAction === 'flagged' ? 'Please describe the issue...' : 'Optional notes about this image...'}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-sm min-h-[80px]"
                  required={reviewAction === 'flagged'}
                />
              </div>

              {/* Submit */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleReview}
                  disabled={submittingReview || (reviewAction === 'flagged' && !reviewNotes.trim())}
                  className={`flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-medium transition-colors disabled:opacity-50 ${
                    reviewAction === 'approved'
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : reviewAction === 'flagged'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-teal-600 hover:bg-teal-700 text-white'
                  }`}
                >
                  {submittingReview ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileCheck className="w-4 h-4" />
                  )}
                  Submit Review
                </button>
                <button
                  onClick={() => setShowReviewModal(false)}
                  className="px-5 py-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image Viewer */}
      {viewerOpen && (
        <EarImageViewer
          images={filteredImages}
          initialIndex={viewerIndex}
          onClose={() => setViewerOpen(false)}
          allUsers={allUsers}
        />
      )}
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  count: number;
  icon: React.ReactNode;
  color: string;
  active: boolean;
  onClick: () => void;
}> = ({ label, count, icon, color, active, onClick }) => {
  const colorMap: Record<string, { bg: string; text: string; activeBg: string; activeText: string }> = {
    amber: { bg: 'bg-amber-50', text: 'text-amber-600', activeBg: 'bg-amber-500', activeText: 'text-white' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', activeBg: 'bg-blue-500', activeText: 'text-white' },
    green: { bg: 'bg-green-50', text: 'text-green-600', activeBg: 'bg-green-500', activeText: 'text-white' },
    red: { bg: 'bg-red-50', text: 'text-red-600', activeBg: 'bg-red-500', activeText: 'text-white' },
  };
  const c = colorMap[color] || colorMap.amber;

  return (
    <button
      onClick={onClick}
      className={`rounded-2xl border p-4 transition-all text-left ${
        active
          ? `${c.activeBg} ${c.activeText} border-transparent shadow-lg`
          : `bg-white border-slate-200 hover:shadow-md`
      }`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 ${
        active ? 'bg-white/20' : c.bg
      }`}>
        <span className={active ? c.activeText : c.text}>{icon}</span>
      </div>
      <p className="text-2xl font-bold">{count}</p>
      <p className={`text-sm ${active ? 'opacity-80' : 'text-slate-500'}`}>{label}</p>
    </button>
  );
};

export default EarImageReviewView;
