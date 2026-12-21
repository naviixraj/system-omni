"use client";

import {
  Globe2,
  Target,
  ArrowRight,
  ArrowUpRight,
  Clock,
  RotateCw,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  X,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatBudget, formatCount, formatPlatformName } from "@/lib/format";

export default function Dashboard() {
  const [stats, setStats] = useState({
    active: 0,
    discovered: 0,
    pitched: 0,
    won: 0,
  });
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<{
    type: "success" | "error" | "partial";
    message: string;
  } | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>("Live");
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const isFetchingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadData = useCallback(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    fetch("/api/stats", { cache: "no-store", signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Stats request failed");
        return res.json();
      })
      .then((data) => {
        setStats({
          discovered: data.discovered ?? 0,
          active: data.active ?? 0,
          pitched: data.pitched ?? 0,
          won: data.won ?? 0,
        });
        setRecentProjects(Array.isArray(data.recentProjects) ? data.recentProjects : []);
        setLastSyncTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        setDbConnected(true);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setDbConnected(false);
        }
      })
      .finally(() => {
        isFetchingRef.current = false;
        setIsLoading(false);
      });
  }, []);

  const triggerScan = async () => {
    setIsScanning(true);
    setScanStatus(null);
    try {
      const res = await fetch("/api/cron", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.errors && data.errors.length > 0) {
          setScanStatus({
            type: "partial",
            message: `Synced ${data.newLeadsFound || 0} new leads. (${data.errors.join("; ")})`,
          });
        } else {
          const removedNote =
            data.expiredLeadsRemoved > 0
              ? ` Removed ${data.expiredLeadsRemoved} expired.`
              : "";
          setScanStatus({
            type: "success",
            message: `Lead sync completed! Found ${data.newLeadsFound || 0} new leads across active platforms.${removedNote}`,
          });
        }
        isFetchingRef.current = false;
        loadData();
      } else {
        const errorMsg = data.error || data.message || "Failed to sync leads from remote platforms";
        setScanStatus({
          type: "error",
          message: `Sync notice: ${errorMsg}.`,
        });
      }
    } catch (err: any) {
      setScanStatus({
        type: "error",
        message: `Network error: ${err.message || "Scraper connection interrupted"}.`,
      });
    }
    setIsScanning(false);
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      if (!document.hidden) loadData();
    }, 15000);
    const onVisibility = () => {
      if (!document.hidden) loadData();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      abortRef.current?.abort();
    };
  }, [loadData]);

  const getPlatformBadge = (platform: string, leadType: string) => {
    switch (platform) {
      case "UPWORK":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "REMOTEOK":
        return "bg-rose-500/10 text-rose-400 border-rose-500/20";
      case "WEWORKREMOTELY":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "HACKER_NEWS":
        return "bg-orange-500/10 text-orange-400 border-orange-500/20";
      case "FIVERR PRO":
        return "bg-teal-500/10 text-teal-400 border-teal-500/20";
      case "GURU":
        return "bg-cyan-500/10 text-cyan-400 border-cyan-500/20";
      case "PEOPLEPERHOUR":
        return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
      case "X (TWITTER)":
        return "bg-neutral-800 text-neutral-300 border-neutral-700";
      case "REDDIT (r/forhire)":
      case "REDDIT (r/slavelabour)":
        return "bg-orange-500/10 text-orange-400 border-orange-500/20";
      case "LINKEDIN":
        return "bg-sky-500/10 text-sky-400 border-sky-500/20";
      case "WELLFOUND":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      default:
        return leadType === "LOCAL"
          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
          : "bg-blue-500/10 text-blue-400 border-blue-500/20";
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-4 sm:space-y-6">
      {/* HEADER */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 sm:pb-4 border-b border-white/[0.08]">
        <div className="w-full sm:w-auto">
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-400 mb-1">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span className="text-neutral-200 font-medium">Overview</span>
          </div>
          <div className="flex items-center justify-between w-full sm:w-auto gap-3">
            <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight">System Command Center</h1>
            <div className="sm:hidden flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Sync {lastSyncTime}</span>
            </div>
          </div>
          <p className="text-xs text-neutral-400 mt-0.5 sm:mt-1 hidden sm:block">
            Autonomous client acquisition and live deal intelligence
          </p>
        </div>

        {/* PRIMARY ACTION */}
        <button
          onClick={triggerScan}
          disabled={isScanning}
          className="premium-button-primary w-full sm:w-auto py-2.5 sm:py-2 px-4 rounded-xl sm:rounded-lg text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer min-h-[44px] sm:min-h-0 whitespace-nowrap shrink-0"
          title="Scan all connected platforms for new leads"
        >
          {isScanning ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Syncing Platforms...</span>
            </>
          ) : (
            <>
              <RotateCw size={15} />
              <span>Sync Leads</span>
            </>
          )}
        </button>
      </header>

      {/* SCAN STATUS FEEDBACK BANNER */}
      {scanStatus && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between transition-all ${
            scanStatus.type === "error"
              ? "bg-rose-500/10 border-rose-500/20 text-rose-300"
              : scanStatus.type === "partial"
              ? "bg-amber-500/10 border-amber-500/20 text-amber-300"
              : "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {scanStatus.type === "error" ? (
              <AlertTriangle size={15} className="text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
            )}
            <span className="leading-snug">{scanStatus.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {scanStatus.type === "error" && (
              <button
                onClick={triggerScan}
                className="text-[11px] underline hover:text-white px-2 py-1 min-h-[36px] flex items-center cursor-pointer"
              >
                Retry
              </button>
            )}
            <button
              onClick={() => setScanStatus(null)}
              className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded text-neutral-400 hover:text-white cursor-pointer"
              aria-label="Dismiss message"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* SYSTEM HEALTH STRIP */}
      <div className="px-3.5 py-2.5 rounded-xl bg-[#0b0c10] border border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-neutral-400 font-medium">System Health:</span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
              dbConnected
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                dbConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            {dbConnected ? "Cloud DB Connected" : "Connection Retrying"}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-[11px] text-neutral-400 font-mono">
          <span className="hidden sm:inline">Scraper: Online (16+ Platforms)</span>
          <span className="text-neutral-600 hidden sm:inline">•</span>
          <span>Updated: {lastSyncTime}</span>
        </div>
      </div>

      {/* KEY PERFORMANCE INDICATORS */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Metric 1: Total Leads (Interactive Link) */}
        <Link
          href="/discovery"
          className="premium-panel p-3.5 sm:p-4 flex flex-col justify-between rounded-xl group cursor-pointer"
        >
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span className="truncate flex items-center gap-1.5 font-medium text-neutral-300">
              <Globe2 size={14} className="text-emerald-400 shrink-0" />
              Total Leads
            </span>
            <ArrowUpRight
              size={14}
              className="text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
            />
          </div>
          {isLoading ? (
            <div className="h-8 w-24 rounded-md bg-white/[0.07] animate-pulse my-0.5" />
          ) : (
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight tabular-nums">
              {formatCount(stats.discovered)}
            </div>
          )}
          <div className="text-[10px] sm:text-[11px] text-neutral-400 mt-1.5 truncate">
            Browse discovery inbox
          </div>
        </Link>

        {/* Metric 2: Pipeline (Interactive Link) */}
        <Link
          href="/pipeline"
          className="premium-panel p-3.5 sm:p-4 flex flex-col justify-between rounded-xl group cursor-pointer"
        >
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span className="truncate flex items-center gap-1.5 font-medium text-neutral-300">
              <Target size={14} className="text-blue-400 shrink-0" />
              Pipeline
            </span>
            <ArrowUpRight
              size={14}
              className="text-neutral-500 group-hover:text-blue-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
            />
          </div>
          {isLoading ? (
            <div className="h-8 w-16 rounded-md bg-white/[0.07] animate-pulse my-0.5" />
          ) : (
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight tabular-nums">
              {formatCount(stats.active)}
            </div>
          )}
          <div className="text-[10px] sm:text-[11px] text-neutral-400 mt-1.5 truncate">
            Active deals in CRM
          </div>
        </Link>

        {/* Metric 3: AI Pitches */}
        <div className="premium-panel p-3.5 sm:p-4 flex flex-col justify-between rounded-xl">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span className="truncate flex items-center gap-1.5 font-medium text-neutral-300">
              <Sparkles size={14} className="text-purple-400 shrink-0" />
              AI Pitches
            </span>
            <span className="text-[10px] text-purple-300 font-medium bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20 shrink-0">
              Outreach
            </span>
          </div>
          {isLoading ? (
            <div className="h-8 w-14 rounded-md bg-white/[0.07] animate-pulse my-0.5" />
          ) : (
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight tabular-nums">
              {formatCount(stats.pitched)}
            </div>
          )}
          <div className="text-[10px] sm:text-[11px] text-neutral-400 mt-1.5 truncate">
            Proposals sent to clients
          </div>
        </div>

        {/* Metric 4: Won Deals */}
        <div className="premium-panel p-3.5 sm:p-4 flex flex-col justify-between rounded-xl">
          <div className="flex items-center justify-between text-neutral-400 text-xs mb-2">
            <span className="truncate flex items-center gap-1.5 font-medium text-neutral-300">
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
              Won Deals
            </span>
            <span className="text-[10px] text-emerald-300 font-medium bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0">
              Closed
            </span>
          </div>
          {isLoading ? (
            <div className="h-8 w-14 rounded-md bg-white/[0.07] animate-pulse my-0.5" />
          ) : (
            <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight tabular-nums">
              {formatCount(stats.won)}
            </div>
          )}
          <div className="text-[10px] sm:text-[11px] text-neutral-400 mt-1.5 truncate">
            Clients successfully won
          </div>
        </div>
      </section>

      {/* INCOMING REAL-TIME LEADS */}
      <section aria-label="Incoming Real-Time Leads" className="premium-panel overflow-hidden rounded-xl">
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock size={15} className="text-blue-400" />
            <h2 className="text-xs font-semibold text-neutral-100 tracking-wider uppercase">
              Incoming Real-Time Leads
            </h2>
            {!isLoading && (
              <span className="text-[10px] bg-white/[0.07] text-neutral-300 px-2 py-0.5 rounded-full font-mono">
                {recentProjects.length}
              </span>
            )}
          </div>
          <Link
            href="/discovery"
            className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors font-medium min-h-[36px]"
          >
            View All <ArrowRight size={13} />
          </Link>
        </div>

        {isLoading ? (
          <div className="divide-y divide-white/[0.06]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-20 rounded bg-white/[0.07]" />
                    <div className="h-4 w-16 rounded bg-white/[0.05]" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-white/[0.08]" />
                  <div className="h-3 w-1/3 rounded bg-white/[0.05]" />
                </div>
                <div className="h-8 w-8 rounded-lg bg-white/[0.05] shrink-0" />
              </div>
            ))}
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs text-neutral-300 font-medium">No new leads in inbox yet.</p>
            <p className="text-[11px] text-neutral-400">
              Click <span className="text-white font-medium">Sync Leads</span> above to scan all platforms now.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recentProjects.map((project) => (
              <Link
                key={project.id}
                href="/discovery"
                className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors group"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center flex-wrap gap-2">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 ${getPlatformBadge(
                        project.platform,
                        project.leadType
                      )}`}
                    >
                      {formatPlatformName(project.platform)}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      {project.leadType === "LOCAL"
                        ? "High Target"
                        : formatBudget(project.budget)}
                    </span>
                  </div>

                  <h3 className="text-xs sm:text-[13px] font-semibold text-neutral-100 group-hover:text-white line-clamp-2 sm:line-clamp-1 leading-snug">
                    {project.title}
                  </h3>

                  <p className="text-[11px] text-neutral-400 truncate">
                    {project.leadType === "LOCAL"
                      ? `Issue: ${project.issueDetected?.replace(/_/g, " ") || "Audit Ready"} • ${
                          project.district || "Local Business"
                        }`
                      : "Global Freelance Opportunity"}
                  </p>
                </div>

                <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.03] text-neutral-400 group-hover:text-white group-hover:bg-white/[0.08] transition-colors shrink-0">
                  <ArrowRight size={14} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
