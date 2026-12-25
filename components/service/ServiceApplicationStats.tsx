"use client";

import { Briefcase, TrendingUp, Target, Clock, CheckCircle, AlertCircle, HelpCircle, Building2, DollarSign, PieChart, BarChart2, MessageSquare, XCircle } from "lucide-react";
import type { ApplicationStats } from "@/lib/service/types";

interface ServiceApplicationStatsProps {
  stats: ApplicationStats | null;
}

export function ServiceApplicationStats({ stats }: ServiceApplicationStatsProps) {
  if (!stats) return null;

  const statCards = [
    {
      label: "Total aplicații",
      value: stats.total,
      icon: Briefcase,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      border: "border-blue-500/20",
    },
    {
      label: "Active",
      value: stats.active,
      icon: Briefcase,
      color: "text-green-400",
      bg: "bg-green-500/10",
      border: "border-green-500/20",
    },
    {
      label: "Rata de răspuns",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      color: stats.responseRate > 50 ? "text-green-400" : stats.responseRate > 20 ? "text-yellow-400" : "text-red-400",
      bg: stats.responseRate > 50 ? "bg-green-500/10" : stats.responseRate > 20 ? "bg-yellow-500/10" : "bg-red-500/10",
      border: stats.responseRate > 50 ? "border-green-500/20" : stats.responseRate > 20 ? "border-yellow-500/20" : "border-red-500/20",
    },
    {
      label: "Zile medii răspuns",
      value: stats.avgDaysToResponse ? `${stats.avgDaysToResponse} zile` : "N/A",
      icon: Clock,
      color: stats.avgDaysToResponse && stats.avgDaysToResponse < 14 ? "text-green-400" : stats.avgDaysToResponse && stats.avgDaysToResponse < 30 ? "text-yellow-400" : "text-gray-400",
      bg: "bg-gray-500/10",
      border: "border-gray-500/20",
    },
    {
      label: "Interviuri programate",
      value: stats.byStage["interview"] || 0,
      icon: Target,
      color: "text-purple-400",
      bg: "bg-purple-500/10",
      border: "border-purple-500/20",
    },
    {
      label: "Oferte primite",
      value: stats.byStage["offer"] || 0,
      icon: CheckCircle,
      color: "text-green-400",
      bg: "bg-green-500/10",
      border: "border-green-500/20",
    },
    {
      label: "Refuzuri",
      value: stats.byStage["Respins de ei"] || 0,
      icon: XCircle,
      color: "text-red-400",
      bg: "bg-red-500/10",
      border: "border-red-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4" data-testid="application-stats">
      {statCards.map((stat, i) => (
        <div
          key={i}
          className={`p-4 rounded-xl border ${stat.bg} ${stat.border} transition-all hover:shadow-lg hover:shadow-[0_0_20px_${stat.color.replace("text-", "").replace("-400", "")}/0.1]`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{stat.label}</p>
              <p className="text-2xl font-bold text-white" style={{ color: stat.color.replace("text-", "") }}>{stat.value}</p>
            </div>
            <div className={`p-2 rounded-lg ${stat.bg} ${stat.border}`}>
              <stat.icon className={`w-5 h-5`} style={{ color: stat.color.replace("text-", "") }} />
            </div>
          </div>
        </div>
      ))}

      {/* By Stage Breakdown */}
      {Object.keys(stats.byStage).length > 0 && (
        <div className="lg:col-span-full">
          <div className="bg-gray-900/50 rounded-xl border border-gray-700 p-4">
            <h4 className="font-medium text-white mb-3 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-blue-400" />
              Distribuție pe stadii
            </h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(stats.byStage).map(([stageKey, count]) => {
                const stageColors: Record<string, string> = {
                  applied: "bg-blue-500",
                  screening: "bg-purple-500",
                  interview: "bg-yellow-500",
                  technical: "bg-orange-500",
                  offer: "bg-green-500",
                  rejected: "bg-red-500",
                  withdrawn: "bg-gray-500",
                  accepted: "bg-emerald-500",
                };
                const stageLabels: Record<string, string> = {
                  applied: "Aplicat",
                  screening: "Screening",
                  interview: "Interviu",
                  technical: "Tehnic",
                  offer: "Ofertă",
                  rejected: "Refuzat",
                  withdrawn: "Retras",
                  accepted: "Acceptat",
                };
                return (
                  <span
                    key={stageKey}
                    className={`px-3 py-1 rounded-full text-xs font-medium text-white ${stageColors[stageKey] || "bg-gray-500"}`}
                  >
                    {stageLabels[stageKey] || stageKey}: {count}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* By Source Breakdown */}
      {Object.keys(stats.bySource).length > 0 && (
        <div className="lg:col-span-full">
          <div className="bg-gray-900/50 rounded-xl border border-gray-700 p-4">
            <h4 className="font-medium text-white mb-3 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-green-400" />
              Distribuție pe surse
            </h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(stats.bySource).map(([sourceKey, count]) => {
                const sourceColors: Record<string, string> = {
                  linkedin: "bg-blue-600",
                  indeed: "bg-blue-500",
                  glassdoor: "bg-green-600",
                  company_site: "bg-purple-600",
                  referral: "bg-yellow-500",
                  recruiter: "bg-pink-500",
                  job_fair: "bg-orange-500",
                  other: "bg-gray-500",
                };
                const sourceLabels: Record<string, string> = {
                  linkedin: "LinkedIn",
                  indeed: "Indeed",
                  glassdoor: "Glassdoor",
                  company_site: "Site companie",
                  referral: "Recomandare",
                  recruiter: "Recruiter",
                  job_fair: "Job Fair",
                  other: "Altul",
                };
                return (
                  <span
                    key={sourceKey}
                    className={`px-3 py-1 rounded-full text-xs font-medium text-white ${sourceColors[sourceKey] || "bg-gray-500"}`}
                  >
                    {sourceLabels[sourceKey] || sourceKey}: {count}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}