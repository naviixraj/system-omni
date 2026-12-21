"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Loader2, Copy, Check, RotateCcw, Globe2, Trash2, Mail, Smartphone, Gauge, Archive, ArrowRight, AlertTriangle } from "lucide-react";
import { formatPlatformName, extractLeadEmail } from "@/lib/format";
import { evaluateFirstWin } from "@/lib/first-win";
import BidTrackerPill from "@/components/BidTrackerPill";

export default function Pipeline() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const [pitches, setPitches] = useState<{ [key: string]: string }>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'QUEUED' | 'PITCHED' | 'WON'>('QUEUED');
  const [freeBids, setFreeBids] = useState<number | null>(null);
  const [bidUpdating, setBidUpdating] = useState(false);
  const [bidWarning, setBidWarning] = useState<{ jobId: string; score: number } | null>(null);
  const [reverseRisk, setReverseRisk] = useState(false);

  const loadBidTracker = () => {
    fetch("/api/bid-tracker", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.freeBidsRemaining === "number") {
          setFreeBids(data.freeBidsRemaining);
        }
      })
      .catch(() => {});
  };

  const adjustBids = async (delta: number) => {
    setBidUpdating(true);
    try {
      const res = await fetch("/api/bid-tracker", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta }),
      });
      const data = await res.json();
      if (typeof data.freeBidsRemaining === "number") {
        setFreeBids(data.freeBidsRemaining);
      }
    } catch {}
    setBidUpdating(false);
  };

  const executeStatusMove = async (jobId: string, newStatus: string) => {
    setBidWarning(null);
    setJobs((prev) => prev.map((job) => (job.id === jobId ? { ...job, status: newStatus } : job)));
    try {
      const res = await fetch("/api/saved-jobs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: jobId, status: newStatus }),
      });
      const data = await res.json();
      if (data?.bidTracker && typeof data.bidTracker.freeBidsRemaining === "number") {
        setFreeBids(data.bidTracker.freeBidsRemaining);
      }
    } catch (error) {
      console.error("Failed to update status", error);
    }
  };

  const attemptMoveToStatus = (jobId: string, newStatus: string) => {
    const targetJob = jobs.find((j) => j.id === jobId);
    if (
      targetJob &&
      targetJob.platform === "FREELANCER" &&
      targetJob.status !== "PITCHED" &&
      newStatus === "PITCHED" &&
      freeBids !== null &&
      freeBids <= 3
    ) {
      const score = evaluateFirstWin(targetJob).score;
      if (score < 75) {
        setBidWarning({ jobId, score });
        return;
      }
    }
    executeStatusMove(jobId, newStatus);
  };

  const handleQuickMove = async (jobId: string, newStatus: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    attemptMoveToStatus(jobId, newStatus);
  };

  useEffect(() => {
    loadBidTracker();
    fetch("/api/saved-jobs", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setJobs(data);
        } else {
          setJobs([]);
        }
      })
      .catch((err) => {
        console.error("Failed to load saved jobs:", err);
        setJobs([]);
      });
  }, []);

  const getPlatformBadge = (platform: string, leadType: string) => {
    switch (platform) {
      case 'UPWORK':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'REMOTEOK':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'WEWORKREMOTELY':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'HACKER_NEWS':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
      case 'FIVERR PRO':
        return 'bg-teal-500/10 text-teal-400 border-teal-500/20';
      case 'GURU':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      case 'PEOPLEPERHOUR':
        return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
      case 'X (TWITTER)':
        return 'bg-neutral-800 text-neutral-300 border-neutral-700';
      case 'REDDIT (r/forhire)':
      case 'REDDIT (r/slavelabour)':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
      case 'LINKEDIN':
        return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
      case 'WELLFOUND':
        return 'bg-red-500/10 text-red-400 border-red-500/20';
      default:
        return leadType === 'LOCAL' 
          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
          : 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    }
  };

  const handleUnsave = async (jobId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setDeletingId(jobId);
    setJobs((prev) => prev.filter((job) => job.id !== jobId));
    try {
      await fetch("/api/saved-jobs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: jobId, status: 'SAVED' }),
      });
    } catch (error) {
      console.error("Failed to return job to discovery", error);
    }
    setDeletingId(null);
  };

  const handleDeletePermanently = async (jobId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setDeletingId(jobId);
    // Optimistic UI update: instantly remove from screen
    setJobs((prev) => prev.filter((job) => job.id !== jobId));
    try {
      await fetch(`/api/saved-jobs?id=${jobId}`, {
        method: "DELETE",
      });
    } catch (error) {
      console.error("Failed to delete job permanently", error);
    }
    setDeletingId(null);
  };

  const handleGeneratePitch = async (job: any, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setGeneratingFor(job.id);
    try {
      const res = await fetch("/api/generate-pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...job, reverseRisk }),
      });
      const data = await res.json();
      if (data && data.pitch) {
        setPitches((prev) => ({ ...prev, [job.id]: data.pitch }));
      }
    } catch (error) {
      console.error("Failed to generate pitch", error);
    }
    setGeneratingFor(null);
  };

  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // DRAG AND DROP LOGIC
  const onDragStart = (e: React.DragEvent, jobId: string) => {
    e.dataTransfer.setData("jobId", jobId);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault(); 
  };

  const onDrop = async (e: React.DragEvent, newStatus: string) => {
    const jobId = e.dataTransfer.getData("jobId");
    if (!jobId) return;
    attemptMoveToStatus(jobId, newStatus);
  };

  const renderColumn = (title: string, statusKey: string, dotColor: string, emptyText: string) => {
    const columnJobs = Array.isArray(jobs) ? jobs.filter((job) => job.status === statusKey) : [];

    return (
      <div 
        className={`w-full min-w-0 flex-col ${statusKey === mobileTab ? 'flex' : 'hidden md:flex'}`}
        onDragOver={onDragOver}
        onDrop={(e) => onDrop(e, statusKey)}
      >
        <div className="flex justify-between items-center mb-3 px-3 py-2 rounded-lg bg-[#0d0e12] border border-white/[0.08]">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`}></span>
            <h3 className="text-xs font-semibold text-neutral-200 tracking-wider uppercase truncate">{title}</h3>
          </div>
          <span className="text-[10px] font-mono font-medium text-neutral-300 bg-white/[0.06] px-2 py-0.5 rounded-full border border-white/[0.08] shrink-0">{columnJobs.length}</span>
        </div>

        <div className={`flex-1 p-2.5 rounded-xl bg-[#0a0b0e] border border-white/[0.06] overflow-y-auto space-y-3 min-h-[260px] md:min-h-[460px] flex flex-col ${columnJobs.length === 0 ? 'border-dashed' : ''}`}>
          {columnJobs.length === 0 && (
            <div className="flex flex-col items-center justify-start text-center p-6 pt-10 text-[12px] text-neutral-400 gap-3">
              <p>{emptyText}</p>
              {statusKey === 'QUEUED' && (
                <Link
                  href="/discovery"
                  className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <span>Explore Discovery</span>
                  <ArrowRight size={13} />
                </Link>
              )}
            </div>
          )}

          {columnJobs.map((job: any) => (
            <div 
              key={job.id} 
              draggable
              onDragStart={(e) => onDragStart(e, job.id)}
              className="bg-[#121214] border border-white/[0.08] hover:border-white/20 p-3.5 sm:p-4 rounded-xl cursor-grab active:cursor-grabbing transition-colors flex flex-col gap-3 shadow-sm"
            >
              <div className="flex justify-between items-start">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getPlatformBadge(job.platform, job.leadType)}`}>
                  {formatPlatformName(job.platform)}
                </span>

                <div className="flex items-center gap-1.5">
                  {(job.url || job.leadType === 'LOCAL') && (
                    <a 
                      href={
                        job.url && job.url.trim() !== '' && job.issueDetected !== 'NO_WEBSITE'
                          ? job.url
                          : `https://www.google.com/search?q=${encodeURIComponent(job.title + " " + (job.district || ""))}`
                      } 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.15] rounded-lg sm:rounded border border-white/[0.08] transition-colors"
                      title={
                        job.url && job.url.trim() !== '' && job.issueDetected !== 'NO_WEBSITE'
                          ? 'Go to Website'
                          : 'Search Business on Google'
                      }
                    >
                      <Globe2 size={14} />
                    </a>
                  )}

                  {/* Quick Mobile UX Audit Button */}
                  {job.leadType === 'LOCAL' && job.issueDetected === 'NOT_MOBILE_FRIENDLY' && job.url && (
                    <a
                      href={`https://pagespeed.web.dev/analysis?url=${encodeURIComponent(job.url)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-purple-400 hover:text-purple-300 hover:bg-purple-500/20 rounded-lg sm:rounded border border-purple-500/20 transition-colors"
                      title="Run Mobile UX Audit on Google PageSpeed"
                    >
                      <Smartphone size={14} />
                    </a>
                  )}

                  {/* Quick PageSpeed Audit Button */}
                  {job.leadType === 'LOCAL' && job.issueDetected === 'SLOW_LOAD' && job.url && (
                    <a
                      href={`https://pagespeed.web.dev/analysis?url=${encodeURIComponent(job.url)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-amber-400 hover:text-amber-300 hover:bg-amber-500/20 rounded-lg sm:rounded border border-amber-500/20 transition-colors"
                      title="Run PageSpeed Performance Audit"
                    >
                      <Gauge size={14} />
                    </a>
                  )}

                  {/* Quick Wayback Archive Button */}
                  {job.leadType === 'LOCAL' && job.issueDetected === 'ERROR' && job.url && (
                    <a
                      href={`https://web.archive.org/web/*/${job.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded-lg sm:rounded border border-red-500/20 transition-colors"
                      title="View Cached Archive on Wayback Machine"
                    >
                      <Archive size={14} />
                    </a>
                  )}
                  <button
                    onClick={(e) => handleUnsave(job.id, e)}
                    disabled={deletingId === job.id}
                    className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-neutral-400 hover:text-blue-400 hover:bg-white/[0.08] active:bg-white/[0.15] rounded-lg sm:rounded border border-white/[0.08] transition-colors cursor-pointer"
                    title="Return to Discovery Feed"
                  >
                    {deletingId === job.id ? <Loader2 size={13} className="animate-spin text-blue-400" /> : <RotateCcw size={14} />}
                  </button>

                  <button
                    onClick={(e) => handleDeletePermanently(job.id, e)}
                    disabled={deletingId === job.id}
                    className="w-8 h-8 sm:w-auto sm:h-auto p-1.5 sm:p-1 flex items-center justify-center text-neutral-400 hover:text-red-400 hover:bg-red-500/20 rounded-lg sm:rounded border border-white/[0.08] transition-colors cursor-pointer"
                    title="Delete permanently from database"
                  >
                    {deletingId === job.id ? <Loader2 size={13} className="animate-spin text-red-400" /> : <Trash2 size={14} />}
                  </button>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-sm text-neutral-100 leading-snug">{job.title}</h4>
                {job.url && job.url !== '' && job.issueDetected !== 'NO_WEBSITE' && (
                  <a href={job.url} target="_blank" rel="noopener noreferrer" className="text-neutral-500 hover:text-blue-400 transition" title="Visit Official Website">
                    <Globe2 size={13} />
                  </a>
                )}
              </div>
              
              <p className="text-neutral-400 font-mono text-[11px] -mt-1">
                {job.leadType === 'LOCAL' ? 'High Priority Local Lead' : (job.budget || 'Open Scope')}
              </p>
              
              {!pitches[job.id] ? (
                <div className="space-y-1.5">
                  <button 
                    onClick={(e) => handleGeneratePitch(job, e)}
                    disabled={generatingFor === job.id}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600/15 to-blue-600/15 hover:from-violet-600/25 hover:to-blue-600/25 active:scale-[0.98] disabled:opacity-50 text-neutral-100 py-2.5 rounded-xl text-xs font-semibold transition-all border border-violet-500/30 shadow-sm cursor-pointer"
                  >
                    {generatingFor === job.id ? (
                      <><Loader2 size={14} className="animate-spin text-violet-400" /> Generating AI Pitch...</>
                    ) : (
                      <><Sparkles size={14} className="text-violet-400" /> Generate AI Pitch</>
                    )}
                  </button>
                  <label className="flex items-center gap-1.5 text-[11px] text-neutral-400 hover:text-neutral-200 cursor-pointer select-none px-1">
                    <input
                      type="checkbox"
                      checked={reverseRisk}
                      onChange={(e) => setReverseRisk(e.target.checked)}
                      className="accent-emerald-500 w-3 h-3 cursor-pointer"
                    />
                    <span>Reverse-Risk (offer 1st section preview)</span>
                  </label>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative group/pitch">
                    <div className="text-[11px] text-neutral-300 bg-[#0d0d10] p-3 rounded-xl border border-white/[0.08] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto custom-scrollbar">
                      {pitches[job.id]}
                    </div>
                    <button 
                      onClick={() => copyToClipboard(job.id, pitches[job.id])}
                      className="absolute top-2 right-2 p-1.5 bg-neutral-800/90 hover:bg-neutral-700 rounded-lg transition text-neutral-300 hover:text-white border border-white/10"
                      title="Copy pitch to clipboard"
                    >
                      {copiedId === job.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                    </button>
                  </div>

                  {(() => {
                    const targetEmail = extractLeadEmail(job);
                    if (targetEmail) {
                      return (
                        <a
                          href={`mailto:${targetEmail}?subject=${encodeURIComponent(`Partnership / Web Proposal: ${job.title}`)}&body=${encodeURIComponent(pitches[job.id])}`}
                          className="w-full min-h-[44px] py-2.5 px-3 bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white border border-blue-400/30 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
                          title={`Send pitch to ${targetEmail}`}
                        >
                          <Mail size={14} /> Send Email ({targetEmail})
                        </a>
                      );
                    }
                    if (job.url && job.leadType !== 'LOCAL') {
                      return (
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full min-h-[44px] py-2.5 px-3 bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white border border-blue-400/30 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
                          title={`Open listing on ${formatPlatformName(job.platform)} to submit pitch`}
                        >
                          <Globe2 size={14} /> Submit Pitch on {formatPlatformName(job.platform)}
                        </a>
                      );
                    }
                    return (
                      <a
                        href={`https://www.google.com/search?q=${encodeURIComponent(job.title + " " + (job.district || "") + " email contact")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[44px] py-2.5 px-3 bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.98] text-neutral-200 border border-white/[0.12] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                        title="No verified email on record — search contact on Google"
                      >
                        <Mail size={14} /> Find Contact Email
                      </a>
                    );
                  })()}
                </div>
              )}

              {/* LOW-SCORE BID GUARD INLINE WARNING */}
              {bidWarning && bidWarning.jobId === job.id && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 space-y-2">
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Low First-Win score (<strong>{bidWarning.score}/100</strong>) &amp; only{" "}
                      <strong>{freeBids}/6</strong> free bids left. Spend 1 bid anyway?
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBidWarning(null)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-neutral-200 text-[11px] font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => executeStatusMove(job.id, "PITCHED")}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 border border-amber-500/40 text-[11px] font-semibold cursor-pointer"
                    >
                      Spend Bid &amp; Move
                    </button>
                  </div>
                </div>
              )}

              {/* QUICK STAGE MOVE BUTTONS (MOBILE & DESKTOP) */}
              <div className="pt-3 mt-1 border-t border-white/[0.08] flex items-center justify-between gap-2">
                <span className="text-[10px] text-neutral-400 uppercase tracking-wider font-semibold">Move</span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {job.status !== 'QUEUED' && (
                    <button
                      onClick={(e) => handleQuickMove(job.id, 'QUEUED', e)}
                      className="min-h-[34px] text-[11px] font-semibold px-2.5 py-1 bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-neutral-200 rounded-lg border border-white/[0.1] transition-all cursor-pointer whitespace-nowrap"
                    >
                      ← Queued
                    </button>
                  )}
                  {job.status !== 'PITCHED' && (
                    <button
                      onClick={(e) => handleQuickMove(job.id, 'PITCHED', e)}
                      className="min-h-[34px] text-[11px] font-semibold px-2.5 py-1 bg-purple-500/20 hover:bg-purple-500/30 active:scale-95 text-purple-200 rounded-lg border border-purple-500/30 transition-all cursor-pointer whitespace-nowrap"
                    >
                      {job.status === 'QUEUED' ? 'Pitched →' : '← Pitched'}
                    </button>
                  )}
                  {job.status !== 'WON' && (
                    <button
                      onClick={(e) => handleQuickMove(job.id, 'WON', e)}
                      className="min-h-[34px] text-[11px] font-semibold px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 text-emerald-200 rounded-lg border border-emerald-500/30 transition-all cursor-pointer whitespace-nowrap"
                    >
                      Mark Won
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1400px] mx-auto min-h-[calc(100vh-100px)] flex flex-col space-y-4">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 mb-0.5 sm:mb-1">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-neutral-300">Pipeline</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight">CRM Pipeline</h1>
          <p className="text-neutral-400 text-xs">Manage deals and outreach through each conversion stage.</p>
        </div>
        <BidTrackerPill freeBids={freeBids} onAdjust={adjustBids} updating={bidUpdating} />
      </div>

      {/* MOBILE CRM SNAPSHOT STRIP */}
      <div className="md:hidden grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-xl bg-[#0d0d10] border border-white/[0.08] text-center">
          <span className="text-[10px] text-neutral-400 uppercase font-semibold">Total Deals</span>
          <p className="text-base font-bold text-white font-mono mt-0.5">{jobs.length}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#0d0d10] border border-purple-500/20 text-center">
          <span className="text-[10px] text-purple-300 uppercase font-semibold">In Pitch</span>
          <p className="text-base font-bold text-purple-400 font-mono mt-0.5">{jobs.filter(j => j.status === 'PITCHED').length}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-[#0d0d10] border border-emerald-500/20 text-center">
          <span className="text-[10px] text-emerald-300 uppercase font-semibold">Won Deals</span>
          <p className="text-base font-bold text-emerald-400 font-mono mt-0.5">{jobs.filter(j => j.status === 'WON').length}</p>
        </div>
      </div>

      {/* MOBILE SEGMENTED COLUMN SWITCHER (IOS STYLE) */}
      <div className="md:hidden flex items-center p-1.5 rounded-xl bg-[#0c0c0e] border border-white/[0.08] gap-1.5 shadow-sm">
        {[
          { key: 'QUEUED', label: 'Queued', count: jobs.filter(j => j.status === 'QUEUED').length, dot: 'bg-blue-400' },
          { key: 'PITCHED', label: 'Pitched', count: jobs.filter(j => j.status === 'PITCHED').length, dot: 'bg-purple-400' },
          { key: 'WON', label: 'Won', count: jobs.filter(j => j.status === 'WON').length, dot: 'bg-emerald-400' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setMobileTab(tab.key as any)}
            className={`flex-1 py-2.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 min-h-[44px] cursor-pointer whitespace-nowrap ${
              mobileTab === tab.key 
                ? 'bg-white/[0.12] text-white border border-white/[0.15] shadow-sm' 
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${tab.dot} ${mobileTab === tab.key ? 'animate-pulse' : 'opacity-70'}`}></span>
            <span>{tab.label}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${mobileTab === tab.key ? 'bg-white/20 text-white' : 'bg-white/[0.04] text-neutral-400'}`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* COLUMNS CONTAINER (DESKTOP 3-COL GRID / MOBILE ACTIVE TAB) */}
      <div className="flex-1 flex flex-col md:grid md:grid-cols-3 gap-4 pb-4">
        {renderColumn("QUEUED LEADS", "QUEUED", "bg-blue-500", "No saved leads. Hunt in the Discovery Feed!")}
        {renderColumn("PITCHED & WAITING", "PITCHED", "bg-purple-500", "Move leads here after sending your AI pitch.")}
        {renderColumn("WON / CLOSED", "WON", "bg-emerald-500", "Move deals here when the client hires you!")}
      </div>
    </div>
  );
}
