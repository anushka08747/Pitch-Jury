import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RoastOutput } from '@/contexts/SessionContext';
import type { Persona } from '@/lib/personas';


interface VerdictViewerProps {
  roasts: RoastOutput[];
  personas: Persona[];
}

function scoreColorClass(s: number): string {
  if (s >= 7.5) return 'text-[hsl(var(--good))]';
  if (s >= 5) return 'text-[hsl(var(--warn))]';
  return 'text-[hsl(var(--bad))]';
}

function barColorClass(s: number): string {
  if (s >= 7.5) return 'bg-[hsl(var(--good))]';
  if (s >= 5) return 'bg-[hsl(var(--warn))]';
  return 'bg-[hsl(var(--bad))]';
}

export default function VerdictViewer({ roasts, personas }: VerdictViewerProps) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);


  const getPersonaImage = (roastName: string) => {
    for (const p of personas) {
      if (p.name === roastName || roastName.includes(p.name)) {
        return p.image;
      }
    }
    return '';
  };

  const goTo = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= roasts.length) return;
      setCurrent(idx);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [roasts.length]
  );

  const handleShowEnterRoom = useCallback(() => {
    navigate('/analysis');
  }, [navigate]);

  const p = roasts[current];
  const isFirst = current === 0;
  const isLast = current === roasts.length - 1;

  const breakdown = p.section_breakdown.map((s, idx) => (
    <div
      key={idx}
      className="bg-[hsl(var(--muted))] border border-white/[0.06] rounded-lg p-3.5 md:p-4"
    >
      <div className="text-[10px] uppercase tracking-[0.1em] font-semibold text-[hsl(var(--primary))] mb-2">
        {s.section}
      </div>
      <div className="text-xs italic text-[hsl(var(--muted-foreground))] border-l-2 border-[hsl(var(--primary)/0.18)] pl-2.5 mb-2 leading-relaxed">
        &ldquo;{s.quote}&rdquo;
      </div>
      <div className="text-[13.5px] text-[hsl(var(--foreground))] leading-relaxed">
        {s.critique}
      </div>
    </div>
  ));

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
        {roasts.map((roast, i) => (
          <button
            key={roast.persona_name}
            onClick={() => goTo(i)}
            className={`flex-shrink-0 flex flex-col items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] cursor-pointer border min-w-[110px] transition-all duration-200 ${
              i === current
                ? 'border-[hsl(var(--primary))] bg-[hsl(var(--muted))] shadow-[0_0_0_1px_hsl(var(--primary)/0.2),0_4px_20px_rgba(0,0,0,0.3)]'
                : 'border-[hsl(var(--primary)/0.12)] bg-[hsl(var(--muted))] hover:border-[hsl(var(--primary)/0.35)] hover:bg-[hsl(var(--muted))]'
            }`}
          >
            <div className="w-12 h-14 relative bg-black rounded-md overflow-hidden">
              <img
                src={getPersonaImage(roast.persona_name)}
                alt={roast.persona_name}
                className="w-full h-full object-contain object-bottom"
              />
            </div>
            <div className="text-[10px] font-semibold text-[hsl(var(--foreground))] text-center leading-tight tracking-wide">
              {roast.persona_name}
            </div>
            <div
              className={`text-[11px] font-bold w-[22px] h-[22px] rounded-full flex items-center justify-center bg-black/30 ${scoreColorClass(roast.score)}`}
              style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
            >
              {roast.score}
            </div>
            <div className="h-0.5 w-full bg-[hsl(var(--primary)/0.12)] rounded-sm mt-0.5">
              <div
                className="h-full rounded-sm bg-[hsl(var(--primary))] transition-[width] duration-300"
                style={{
                  width:
                    i < current ? '100%' : i === current ? '50%' : '0%',
                }}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Verdict Panel */}
      <div
        className="bg-[hsl(var(--muted))] border border-[hsl(var(--primary)/0.18)] rounded-[14px] overflow-hidden"
        style={{
          animation: 'panelIn 0.35s cubic-bezier(0.2, 0.8, 0.3, 1)',
        }}
      >
        {/* Persona Hero */}
        <div
          className="flex items-end gap-0 border-b border-[hsl(var(--primary)/0.18)] min-h-[200px] relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, hsl(var(--muted)) 0%, hsl(var(--card)) 100%)',
          }}
        >
          {/* Radial gradient overlay */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 50% 80% at 15% 100%, hsl(var(--primary) / 0.06) 0%, transparent 70%)',
            }}
          />

          {/* Hero Image */}
          <div className="w-[180px] flex-shrink-0 h-[200px] relative bg-black">
            <img
              src={getPersonaImage(p.persona_name)}
              alt={p.persona_name}
              className="w-full h-full object-contain object-bottom block"
            />
            <div
              className="absolute right-0 top-0 bottom-0 w-[60px]"
              style={{
                background: 'linear-gradient(90deg, transparent, hsl(var(--muted)))',
              }}
            />
          </div>

          {/* Hero Content */}
          <div className="flex-1 py-6 px-5 md:px-7 relative z-10">
            <div
              className="text-[26px] font-black text-[hsl(var(--foreground))] mb-1 leading-tight"
              style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
            >
              {p.persona_name}
            </div>
            <div className="text-[11px] uppercase tracking-[0.12em] text-[hsl(var(--primary))] mb-4">
              {p.persona_role}
            </div>

            {/* Score Row */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`text-[52px] font-black leading-none ${scoreColorClass(p.score)}`}
                style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
              >
                {p.score}
              </div>
              <div className="text-xl text-[hsl(var(--muted-foreground))]">/10</div>
              <div className="flex-1 max-w-[200px]">
                <div className="h-1 bg-white/10 rounded-sm overflow-hidden mb-1">
                  <div
                    className={`h-full rounded-sm transition-[width] duration-[800ms] ${barColorClass(p.score)}`}
                    style={{ width: `${p.score * 10}%` }}
                  />
                </div>
                <div className="text-[13px] text-[hsl(var(--muted-foreground))] italic leading-relaxed">
                  {p.score_rationale}
                </div>
              </div>
            </div>

            {/* Verdict Text */}
            <div className="text-base leading-relaxed text-[hsl(var(--foreground))] italic border-l-2 border-[hsl(var(--primary)/0.18)] pl-3.5 mt-3">
              &ldquo;{p.verdict}&rdquo;
            </div>
          </div>
        </div>

        {/* Panel Body */}
        <div className="p-6 md:p-7">
          {/* Sharpest Objection */}
          <div className="mb-7">
            <div className="text-[9px] uppercase tracking-[0.45em] text-[hsl(var(--primary))] mb-3.5 flex items-center gap-2">
              Sharpest objection
              <span className="flex-1 h-px bg-gradient-to-r from-[hsl(var(--primary)/0.2)] to-transparent" />
            </div>
            <div className="bg-[hsl(var(--bad)/0.06)] border border-[hsl(var(--bad)/0.2)] rounded-lg p-4 mb-3.5">
              <div className="text-sm italic text-[hsl(var(--muted-foreground))] border-l-2 border-[hsl(var(--bad)/0.4)] pl-3 mb-3 leading-relaxed">
                &ldquo;{p.sharpest_objection.quote}&rdquo;
              </div>
              <div className="text-sm text-[hsl(var(--foreground))] leading-relaxed">
                {p.sharpest_objection.objection}
              </div>
            </div>
          </div>

          {/* Section Breakdown */}
          <div className="mb-7">
            <div className="text-[9px] uppercase tracking-[0.45em] text-[hsl(var(--primary))] mb-3.5 flex items-center gap-2">
              Section breakdown
              <span className="flex-1 h-px bg-gradient-to-r from-[hsl(var(--primary)/0.2)] to-transparent" />
            </div>
            <div className="flex flex-col gap-3">{breakdown}</div>
          </div>

          {/* What Would Change My Mind */}
          <div>
            <div className="text-[9px] uppercase tracking-[0.45em] text-[hsl(var(--primary))] mb-3.5 flex items-center gap-2">
              What would change my mind
              <span className="flex-1 h-px bg-gradient-to-r from-[hsl(var(--primary)/0.2)] to-transparent" />
            </div>
            <div className="bg-[hsl(var(--primary)/0.06)] border border-[hsl(var(--primary)/0.2)] rounded-lg p-4">
              <div className="text-sm text-[hsl(var(--foreground))] leading-relaxed italic">
                {p.what_would_change_my_mind}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <button
          onClick={() => goTo(current - 1)}
          disabled={isFirst}
          className="flex items-center gap-2 bg-transparent border border-[hsl(var(--primary)/0.25)] rounded-md px-5 py-2.5 text-sm text-[hsl(var(--primary))] tracking-wide transition-all duration-200 hover:bg-[hsl(var(--primary)/0.08)] hover:border-[hsl(var(--primary))] disabled:opacity-30 disabled:cursor-not-allowed"
          style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
        >
          &larr; Previous
        </button>
        <div className="text-xs text-[hsl(var(--muted-foreground))] tracking-wide">
          {current + 1} of {roasts.length}
        </div>
        {!isLast ? (
          <button
            onClick={() => goTo(current + 1)}
            className="flex items-center gap-2 bg-[hsl(var(--primary))] text-[hsl(var(--card))] border border-[hsl(var(--primary))] rounded-md px-5 py-2.5 text-sm font-semibold tracking-wide transition-all duration-200 hover:bg-[hsl(var(--accent-strong))] hover:border-[hsl(var(--accent-strong))]"
            style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
          >
            Next reviewer &rarr;
          </button>
        ) : (
          <button
            onClick={handleShowEnterRoom}
            className="flex items-center gap-2 bg-[hsl(var(--primary))] text-[hsl(var(--card))] border border-[hsl(var(--primary))] rounded-md px-5 py-2.5 text-sm font-semibold tracking-wide transition-all duration-200 hover:bg-[hsl(var(--accent-strong))] hover:border-[hsl(var(--accent-strong))]"
            style={{ fontFamily: "'Lexend', 'DM Sans', sans-serif" }}
          >
            All verdicts read &rarr;
          </button>
        )}
      </div>

      <style>{`
        @keyframes panelIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes btnPulse {
          0%, 100% { box-shadow: 0 0 0 0 hsl(var(--primary) / 0.4); }
          50% { box-shadow: 0 0 0 8px hsl(var(--primary) / 0); }
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
