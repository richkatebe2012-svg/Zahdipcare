import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchPrescriptionAuditLog,
  getAuditActionConfig,
  type AuditEntry,
  type AuditAction,
} from '@/lib/prescriptionAudit';
import {
  PlusCircle, Edit3, ShieldCheck, Package, FileDown, Mail,
  Eye, Printer, RefreshCw, PenTool, Clock, ChevronDown,
  ChevronUp, Globe, User, Filter, Loader2, History,
  AlertCircle
} from 'lucide-react';

interface AuditTimelineProps {
  prescriptionId: string;
  refreshTrigger?: number;
}

const iconMap: Record<string, React.ReactNode> = {
  'plus-circle': <PlusCircle className="w-3.5 h-3.5" />,
  'edit': <Edit3 className="w-3.5 h-3.5" />,
  'shield-check': <ShieldCheck className="w-3.5 h-3.5" />,
  'package': <Package className="w-3.5 h-3.5" />,
  'file-down': <FileDown className="w-3.5 h-3.5" />,
  'mail': <Mail className="w-3.5 h-3.5" />,
  'eye': <Eye className="w-3.5 h-3.5" />,
  'printer': <Printer className="w-3.5 h-3.5" />,
  'refresh-cw': <RefreshCw className="w-3.5 h-3.5" />,
  'pen-tool': <PenTool className="w-3.5 h-3.5" />,
};

function formatRelativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function groupByDate(entries: AuditEntry[]): { date: string; entries: AuditEntry[] }[] {
  const groups: Record<string, AuditEntry[]> = {};
  for (const entry of entries) {
    const dateKey = new Date(entry.created_at).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(entry);
  }
  return Object.entries(groups).map(([date, entries]) => ({ date, entries }));
}

const AuditTimeline: React.FC<AuditTimelineProps> = ({ prescriptionId, refreshTrigger = 0 }) => {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);
  const [filterAction, setFilterAction] = useState<AuditAction | 'all'>('all');
  const [showAll, setShowAll] = useState(false);

  const loadAuditLog = useCallback(async () => {
    setLoading(true);
    const data = await fetchPrescriptionAuditLog(prescriptionId);
    setEntries(data);
    setLoading(false);
  }, [prescriptionId]);

  useEffect(() => {
    loadAuditLog();
  }, [loadAuditLog, refreshTrigger]);

  const filteredEntries = filterAction === 'all'
    ? entries
    : entries.filter(e => e.action === filterAction);

  const displayEntries = showAll ? filteredEntries : filteredEntries.slice(0, 10);
  const groupedEntries = groupByDate(displayEntries);

  // Get unique actions for filter
  const uniqueActions = [...new Set(entries.map(e => e.action))];

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
            <History className="w-4.5 h-4.5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Activity Log</h4>
            <p className="text-xs text-slate-500">Loading audit trail...</p>
          </div>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 text-violet-500 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-purple-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <History className="w-4 h-4 text-white" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">Activity Log</h4>
              <p className="text-xs text-slate-500">
                {entries.length} event{entries.length !== 1 ? 's' : ''} recorded
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Filter dropdown */}
            {uniqueActions.length > 1 && (
              <div className="relative">
                <select
                  value={filterAction}
                  onChange={(e) => setFilterAction(e.target.value as AuditAction | 'all')}
                  className="appearance-none pl-7 pr-8 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none"
                >
                  <option value="all">All Events</option>
                  {uniqueActions.map((action) => (
                    <option key={action} value={action}>
                      {getAuditActionConfig(action as AuditAction).label}
                    </option>
                  ))}
                </select>
                <Filter className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>
            )}
            {/* Refresh */}
            <button
              onClick={loadAuditLog}
              className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 transition-colors"
              title="Refresh audit log"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Timeline Content */}
      <div className="px-6 py-4">
        {filteredEntries.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
              <History className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm font-medium text-slate-600">No activity recorded</p>
            <p className="text-xs text-slate-400 mt-1">
              {filterAction !== 'all'
                ? 'Try changing the filter to see more events.'
                : 'Actions on this prescription will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedEntries.map((group) => (
              <div key={group.date}>
                {/* Date header */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-px flex-1 bg-slate-100" />
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-2 bg-white">
                    {group.date}
                  </span>
                  <div className="h-px flex-1 bg-slate-100" />
                </div>

                {/* Timeline entries */}
                <div className="relative">
                  {/* Vertical line */}
                  <div className="absolute left-[17px] top-3 bottom-3 w-0.5 bg-gradient-to-b from-slate-200 via-slate-200 to-transparent" />

                  <div className="space-y-0">
                    {group.entries.map((entry, idx) => {
                      const config = getAuditActionConfig(entry.action as AuditAction);
                      const isExpanded = expandedEntry === entry.id;
                      const isLast = idx === group.entries.length - 1;

                      return (
                        <div key={entry.id} className="relative group">
                          <button
                            onClick={() => setExpandedEntry(isExpanded ? null : entry.id)}
                            className="w-full text-left"
                          >
                            <div className="flex items-start gap-3 py-2.5 pl-0 pr-2 rounded-xl hover:bg-slate-50/80 transition-colors">
                              {/* Timeline dot */}
                              <div className="relative z-10 flex-shrink-0">
                                <div className={`w-[35px] h-[35px] rounded-full flex items-center justify-center border-2 border-white shadow-sm ${config.bgColor}`}>
                                  <span className={config.color}>
                                    {iconMap[config.icon] || <Clock className="w-3.5 h-3.5" />}
                                  </span>
                                </div>
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0 pt-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 leading-tight">
                                      {config.label}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                                      <span className="text-xs text-slate-500 flex items-center gap-1">
                                        <User className="w-3 h-3" />
                                        {entry.user_name}
                                      </span>
                                      {entry.user_role && (
                                        <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded capitalize">
                                          {entry.user_role.replace(/_/g, ' ')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 flex-shrink-0">
                                    <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                      {formatRelativeTime(entry.created_at)}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3 h-3 text-slate-400" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    )}
                                  </div>
                                </div>

                                {/* Notes preview */}
                                {entry.notes && !isExpanded && (
                                  <p className="text-xs text-slate-400 mt-1 truncate max-w-[300px]">
                                    {entry.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>

                          {/* Expanded details */}
                          {isExpanded && (
                            <div className="ml-[47px] mb-3 mt-0">
                              <div className={`rounded-xl border ${config.borderColor} ${config.bgColor} p-4 space-y-3`}>
                                {/* Description */}
                                <p className="text-xs text-slate-600">{config.description}</p>

                                {/* Notes */}
                                {entry.notes && (
                                  <div>
                                    <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Notes</p>
                                    <p className="text-xs text-slate-700">{entry.notes}</p>
                                  </div>
                                )}

                                {/* Metadata */}
                                {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                                  <div>
                                    <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Details</p>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {Object.entries(entry.metadata).map(([key, value]) => (
                                        <div key={key} className="flex items-center gap-1.5">
                                          <span className="text-[10px] text-slate-400 capitalize">{key.replace(/_/g, ' ')}:</span>
                                          <span className="text-[10px] font-medium text-slate-700 truncate">
                                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Technical details */}
                                <div className="pt-2 border-t border-slate-200/50">
                                  <div className="flex items-center gap-4 flex-wrap">
                                    {/* IP Address */}
                                    {entry.ip_address && entry.ip_address !== 'unknown' && (
                                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                        <Globe className="w-3 h-3" />
                                        IP: {entry.ip_address}
                                      </span>
                                    )}
                                    {/* Timestamp */}
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {new Date(entry.created_at).toLocaleString('en-US', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                      })}
                                    </span>
                                    {/* Entry ID */}
                                    <span className="text-[10px] text-slate-300 font-mono">
                                      #{entry.id.substring(0, 8)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}

            {/* Show more / less */}
            {filteredEntries.length > 10 && (
              <div className="text-center pt-2">
                <button
                  onClick={() => setShowAll(!showAll)}
                  className="text-xs font-medium text-violet-600 hover:text-violet-800 px-4 py-2 rounded-lg hover:bg-violet-50 transition-colors"
                >
                  {showAll
                    ? `Show less`
                    : `Show all ${filteredEntries.length} events`
                  }
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer stats */}
      {entries.length > 0 && (
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3 flex-wrap">
              {/* Action type counts */}
              {uniqueActions.slice(0, 5).map((action) => {
                const config = getAuditActionConfig(action as AuditAction);
                const count = entries.filter(e => e.action === action).length;
                return (
                  <span
                    key={action}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${config.bgColor} ${config.color} border ${config.borderColor}`}
                  >
                    {iconMap[config.icon]}
                    {count}
                  </span>
                );
              })}
            </div>
            <span className="text-[10px] text-slate-400">
              Last activity: {formatRelativeTime(entries[0]?.created_at)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditTimeline;
