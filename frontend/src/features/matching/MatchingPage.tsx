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
        setCandidates(data);
        if (data.length > 0 && !selectedCandidate) {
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
      alert(`Intelligent scan complete! Found ${res.candidates_created} potential candidate linkages.`);
      fetchCandidates();
    } catch (err: any) {
      alert(`Matching scan error: ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleDecision = async (id: string, decision: 'accepted' | 'rejected' | 'deferred') => {
    try {
      await api.decideMatchCandidate(id, decision, `Reviewed by officer: ${decision}`);
      fetchCandidates();
    } catch (err: any) {
      alert(`Decision error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Scan Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <GitMerge className="h-5 w-5 text-purple-400" />
            Intelligent Candidate Matching & Multi-Source Reconciliation
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Explainable feature matching across heterogeneous cadastral datasets and municipal registers.
          </p>
        </div>

        {hasPermission('matching:run') && (
          <button
            onClick={handleRunMatching}
            disabled={isScanning}
            className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-purple-600/30 hover:bg-purple-500 disabled:opacity-50 transition"
          >
            <Play className={`h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
            {isScanning ? 'Scanning Geometries...' : 'Run Matching Scan'}
          </button>
        )}
      </div>

      {/* Boundary Safeguard Disclaimer (Blueprint Sec 6.3 & 13.2) */}
      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <ShieldAlert className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Non-destructive Matching Policy:</strong> Algorithmic matching generates evidence-based candidate scores (0–100%) as a prioritization aid. The system never silently merges uncertain records or determines legal title without human adjudication.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="pending">Pending Review</option>
            <option value="accepted">Accepted Links</option>
            <option value="rejected">Rejected Candidates</option>
            <option value="">All Candidates</option>
          </select>

          <select
            value={scoreBand}
            onChange={(e) => setScoreBand(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="">All Confidence Bands</option>
            <option value="high">High Confidence (&gt;80%)</option>
            <option value="medium">Medium Confidence (50-80%)</option>
            <option value="low">Low Confidence (&lt;50%)</option>
          </select>
        </div>

        <button
          onClick={fetchCandidates}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Main Candidate Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {candidates.length === 0 ? (
          <div className="lg:col-span-2 py-16 text-center text-slate-500 text-xs rounded-xl border border-slate-800 bg-slate-900">
            No candidate linkages found for current filter. Click "Run Matching Scan" to compare imported features.
          </div>
        ) : (
          candidates.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4 hover:border-slate-700 transition shadow-xl"
            >
              {/* Header with Score and Band */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                      c.score_band === 'high'
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                        : c.score_band === 'medium'
                        ? 'bg-amber-950/70 text-amber-300 border-amber-800'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {c.score_band.toUpperCase()} CONFIDENCE
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    Score: <strong>{(c.score * 100).toFixed(0)}%</strong>
                  </span>
                </div>

                <span className="text-[10px] uppercase font-bold text-slate-500">
                  Status: {c.status}
                </span>
              </div>

              {/* Side-by-Side Records */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                {/* Left Source Feature */}
                <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/50 space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Primary Cadastral Feature</p>
                  <p className="font-semibold text-brand-300 truncate font-mono">
                    {c.left_feature_summary?.key || 'Cadastral Feature'}
                  </p>
                  <p className="text-slate-400 text-[11px] truncate">
                    ID: {c.left_source_feature_id.slice(0, 10)}...
                  </p>
                </div>

                {/* Right Source Feature */}
                <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/50 space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Matching Candidate Feature</p>
                  <p className="font-semibold text-purple-300 truncate font-mono">
                    {c.right_feature_summary?.key || 'Survey / Register'}
                  </p>
                  <p className="text-slate-400 text-[11px] truncate">
                    ID: {c.right_source_feature_id.slice(0, 10)}...
                  </p>
                </div>
              </div>

              {/* Explainable Evidence Breakdown */}
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 text-xs space-y-2">
                <p className="text-[11px] font-semibold text-slate-300">Explainable Match Evidence:</p>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-400">
                  <div>
                    <span>Identifier: </span>
                    <strong className="text-slate-200">{c.evidence.identifier?.evidence || 'N/A'}</strong>
                  </div>
                  <div>
                    <span>Address Sim: </span>
                    <strong className="text-slate-200">
                      {c.evidence.address?.score ? `${(c.evidence.address.score * 100).toFixed(0)}%` : '0%'}
                    </strong>
                  </div>
                  <div>
                    <span>Spatial: </span>
                    <strong className="text-slate-200">{c.evidence.spatial?.evidence || 'Centroid'}</strong>
                  </div>
                </div>
                {c.evidence.explanation && (
                  <p className="text-[11px] text-slate-400 italic pt-1 border-t border-slate-800/60">
                    "{c.evidence.explanation}"
                  </p>
                )}
              </div>

              {/* Review Controls (Land-Record Officer / Admin only) */}
              {c.status === 'pending' && hasPermission('matching:review') && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleDecision(c.id, 'rejected')}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-red-950/60 hover:text-red-300 border border-slate-700 text-slate-300 text-xs font-semibold transition"
                  >
                    Reject Match
                  </button>
                  <button
                    onClick={() => handleDecision(c.id, 'accepted')}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition"
                  >
                    Establish Link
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
