import React, { useEffect, useState } from 'react';
import {
  GitMerge,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Info,
} from 'lucide-react';
import { api, MatchCandidate } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const MatchingPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [scoreBand, setScoreBand] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<MatchCandidate | null>(null);

  const fetchCandidates = () => {
    setLoading(true);
    api.getMatchCandidates({
      status: statusFilter || undefined,
      score_band: scoreBand || undefined,
    })
      .then((data) => {
        setCandidates(data || []);
        if (data && data.length > 0 && !selectedCandidate) {
          setSelectedCandidate(data[0]);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCandidates();
  }, [statusFilter, scoreBand]);

  const handleRunMatching = async () => {
    setIsScanning(true);
    try {
      const res = await api.runMatchingJob();
      alert(`Matching scan completed. Found ${res.candidates_created} potential matches to review.`);
      fetchCandidates();
    } catch (err: any) {
      alert(`Matching scan error: ${err.message || 'Something went wrong. Please try again.'}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleDecision = async (id: string, decision: 'accepted' | 'rejected' | 'deferred') => {
    try {
      await api.decideMatchCandidate(id, decision, `Reviewed by officer: ${decision}`);
      fetchCandidates();
    } catch (err: any) {
      alert(`Decision error: ${err.message || 'Something went wrong. Please try again.'}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Scan Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Find Matching Records
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Compare records from different datasets to identify duplicate or related land parcels. Decisions require human review.
          </p>
        </div>

        {hasPermission('matching:run') && (
          <button
            onClick={handleRunMatching}
            disabled={isScanning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Play className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning Records...' : 'Find Matching Records'}</span>
          </button>
        )}
      </div>

      {/* Boundary Safeguard Disclaimer */}
      <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-3">
        <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed text-[11px]">
          <strong>Review Policy:</strong> Automated matching calculates confidence scores (0–100%) to help prioritize reviews. Records are not automatically merged without human approval.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-xs">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="pending">Pending Review</option>
            <option value="accepted">Accepted Links</option>
            <option value="rejected">Rejected Matches</option>
            <option value="">All Candidates</option>
          </select>

          <select
            value={scoreBand}
            onChange={(e) => setScoreBand(e.target.value)}
            className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">All Confidence Levels</option>
            <option value="high">High Confidence (&gt;80%)</option>
            <option value="medium">Medium Confidence (50-80%)</option>
            <option value="low">Low Confidence (&lt;50%)</option>
          </select>
        </div>

        <button
          onClick={fetchCandidates}
          disabled={loading}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
          title="Refresh matches"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </div>

      {/* Main Candidate Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {candidates.length === 0 ? (
          <div className="lg:col-span-2 py-16 text-center text-slate-500 dark:text-slate-400 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            No matching candidates found for current filter. Click "Find Matching Records" to run comparison.
          </div>
        ) : (
          candidates.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm"
            >
              {/* Header with Score and Band */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                      c.score_band === 'high'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        : c.score_band === 'medium'
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {c.score_band} Confidence
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                    Score: <strong>{(c.score * 100).toFixed(0)}%</strong>
                  </span>
                </div>

                <span className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                  Status: {c.status}
                </span>
              </div>

              {/* Side-by-Side Records */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                {/* Left Source Feature */}
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Primary Land Parcel</p>
                  <p className="font-semibold text-blue-700 dark:text-blue-300 truncate font-mono">
                    {c.left_feature_summary?.key || 'Cadastral Feature'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                    ID: {c.left_source_feature_id.slice(0, 10)}...
                  </p>
                </div>

                {/* Right Source Feature */}
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 space-y-1">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Candidate Record</p>
                  <p className="font-semibold text-purple-700 dark:text-purple-300 truncate font-mono">
                    {c.right_feature_summary?.key || 'Survey / Register'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                    ID: {c.right_source_feature_id.slice(0, 10)}...
                  </p>
                </div>
              </div>

              {/* Explainable Evidence Breakdown */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Matching Evidence:</p>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                  <div>
                    <span>Identifier: </span>
                    <strong className="text-slate-800 dark:text-slate-200">{c.evidence.identifier?.evidence || 'N/A'}</strong>
                  </div>
                  <div>
                    <span>Address Sim: </span>
                    <strong className="text-slate-800 dark:text-slate-200">
                      {c.evidence.address?.score ? `${(c.evidence.address.score * 100).toFixed(0)}%` : '0%'}
                    </strong>
                  </div>
                  <div>
                    <span>Spatial: </span>
                    <strong className="text-slate-800 dark:text-slate-200">{c.evidence.spatial?.evidence || 'Centroid'}</strong>
                  </div>
                </div>
                {c.evidence.explanation && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic pt-1 border-t border-slate-200 dark:border-slate-800">
                    "{c.evidence.explanation}"
                  </p>
                )}
              </div>

              {/* Review Controls (Land-Record Officer / Admin only) */}
              {c.status === 'pending' && hasPermission('matching:review') && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleDecision(c.id, 'rejected')}
                    className="flex-1 py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-700 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-300 text-xs font-semibold transition"
                  >
                    Reject Match
                  </button>
                  <button
                    onClick={() => handleDecision(c.id, 'accepted')}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    Confirm Link
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
