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
      .then(setProposals)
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
      alert(`Proposal ${decision} successfully.`);
      setSelectedProposal(null);
      setDecisionNote('');
      fetchProposals();
    } catch (err: any) {
      alert(`Decision error: ${err.message}`);
    } finally {
      setIsDeciding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-purple-400" />
            Cadastral Change Proposals & Review Queue
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Human-in-the-loop review before publication. No algorithm or surveyor silently mutates official approved boundaries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All Proposals</option>
          </select>
          <button
            onClick={fetchProposals}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Proposal List */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-850 text-slate-400 uppercase text-[10px] font-semibold">
                <th className="py-3 px-4">Target Parcel</th>
                <th className="py-3 px-4">Proposed Patch</th>
                <th className="py-3 px-4">Rationale</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {proposals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No change proposals found matching current filter.
                  </td>
                </tr>
              ) : (
                proposals.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedProposal(p)}
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${
                      selectedProposal?.id === p.id ? 'bg-slate-800/60' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-medium text-brand-300">
                      {p.canonical_id.slice(0, 8)}...
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] text-slate-300">
                        {Object.keys(p.proposed_patch || {}).join(', ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400 truncate max-w-xs">
                      {p.rationale}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[11px]">
                      {new Date(p.submitted_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          p.status === 'pending'
                            ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                            : p.status === 'approved'
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                            : 'bg-red-950/60 text-red-300 border-red-800'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white">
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
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 flex flex-col justify-between shadow-xl">
          {selectedProposal ? (
            <div className="space-y-4 text-xs">
              <div className="pb-3 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-purple-400">Proposal {selectedProposal.id.slice(0, 8)}</span>
                  <h3 className="text-sm font-bold text-white mt-0.5">Proposed Modifications</h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  {selectedProposal.status}
                </span>
              </div>

              {/* Rationale Quote */}
              <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/50">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Submitter's Justification:</p>
                <p className="text-slate-200 mt-1 italic">"{selectedProposal.rationale}"</p>
              </div>

              {/* Proposed Patch JSON preview */}
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Patch Payload:</p>
                <pre className="p-3 rounded-lg bg-slate-950 text-[11px] font-mono text-brand-300 overflow-x-auto border border-slate-800">
                  {JSON.stringify(selectedProposal.proposed_patch, null, 2)}
                </pre>
              </div>

              {/* Decision Note & Buttons if pending */}
              {selectedProposal.status === 'pending' && hasPermission('change:review') && (
                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Reviewer Decision Note (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={decisionNote}
                      onChange={(e) => setDecisionNote(e.target.value)}
                      placeholder="e.g. Field peg verification matches proposed alignment."
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 p-2 text-xs text-slate-100 placeholder-slate-500"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDecision('rejected')}
                      disabled={isDeciding}
                      className="flex-1 py-2 px-3 rounded-xl bg-red-950/80 hover:bg-red-900 border border-red-800 text-red-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject Proposal
                    </button>
                    <button
                      onClick={() => handleDecision('approved')}
                      disabled={isDeciding}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Commit
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-slate-500 text-xs">
              <FileCheck2 className="mx-auto h-8 w-8 text-slate-600 mb-2" />
              Select a change proposal from the list to review before/after values and approve.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
