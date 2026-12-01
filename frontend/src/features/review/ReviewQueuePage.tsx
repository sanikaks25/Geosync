import React, { useEffect, useState } from 'react';
import {
  FileCheck2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Eye,
  Check,
  X,
} from 'lucide-react';
import { api, ChangeProposal } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const ReviewQueuePage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [proposals, setProposals] = useState<ChangeProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedProposal, setSelectedProposal] = useState<ChangeProposal | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [isDeciding, setIsDeciding] = useState(false);

  const fetchProposals = () => {
    setLoading(true);
    api.getChangeProposals(statusFilter || undefined)
      .then((data) => {
        setProposals(data || []);
        if (data && data.length > 0 && !selectedProposal) {
          setSelectedProposal(data[0]);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProposals();
  }, [statusFilter]);

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selectedProposal) return;
    setIsDeciding(true);
    try {
      await api.decideChangeProposal(selectedProposal.id, decision, decisionNote);
      alert(`Proposal ${decision === 'approved' ? 'approved' : 'rejected'} successfully.`);
      setSelectedProposal(null);
      setDecisionNote('');
      fetchProposals();
    } catch (err: any) {
      alert(`Decision error: ${err.message || 'Something went wrong. Please try again.'}`);
    } finally {
      setIsDeciding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Review Queue
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Review proposed changes to land records before they are saved to the official database.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All Proposals</option>
          </select>
          <button
            onClick={fetchProposals}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
            title="Refresh proposals"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Proposal List */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 text-slate-600 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                <th className="py-3 px-4">Target Parcel</th>
                <th className="py-3 px-4">Proposed Changes</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {proposals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No change proposals found matching current filter.
                  </td>
                </tr>
              ) : (
                proposals.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedProposal(p)}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer ${
                      selectedProposal?.id === p.id ? 'bg-blue-50/60 dark:bg-slate-800/80' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-medium text-blue-600 dark:text-blue-400">
                      {p.canonical_id.slice(0, 8)}...
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {Object.keys(p.proposed_patch || {}).join(', ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 truncate max-w-xs">
                      {p.rationale}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                      {new Date(p.submitted_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                          p.status === 'pending'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                            : p.status === 'approved'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Side-by-Side Review Panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between shadow-sm">
          {selectedProposal ? (
            <div className="space-y-4 text-xs">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">
                    Proposal {selectedProposal.id.slice(0, 8)}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    Proposed Modifications
                  </h3>
                </div>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {selectedProposal.status}
                </span>
              </div>

              {/* Rationale Quote */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  Submitter's Reason:
                </p>
                <p className="text-slate-800 dark:text-slate-200 mt-1 italic">
                  "{selectedProposal.rationale}"
                </p>
              </div>

              {/* Proposed Patch JSON preview */}
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Proposed Values:
                </p>
                <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 text-[11px] font-mono text-slate-800 dark:text-slate-200 overflow-x-auto border border-slate-200 dark:border-slate-800">
                  {JSON.stringify(selectedProposal.proposed_patch, null, 2)}
                </pre>
              </div>

              {/* Decision Note & Buttons if pending */}
              {selectedProposal.status === 'pending' && hasPermission('change:review') && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Officer Review Note (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={decisionNote}
                      onChange={(e) => setDecisionNote(e.target.value)}
                      placeholder="Enter notes on field verification or reasons for approval/rejection..."
                      className="w-full rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 p-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDecision('rejected')}
                      disabled={isDeciding}
                      className="flex-1 py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-700 dark:text-slate-200 hover:text-red-700 dark:hover:text-red-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      onClick={() => handleDecision('approved')}
                      disabled={isDeciding}
                      className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-xs">
              <FileCheck2 className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              Select a change proposal from the list to review attributes and make an officer decision.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
