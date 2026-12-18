import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Gavel,
  Loader2,
  MessagesSquare,
  ScanSearch,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import ThemeToggle from '@/components/common/ThemeToggle';
import { useSession } from '@/contexts/SessionContext';
import { getPanelByKey } from '@/lib/personas';

type MockRow = { key: string; name: string; archetype: string; image?: string; score?: number };

const features = [
  {
    icon: Users,
    tint: 'bg-[hsl(243_78%_94%)] text-[hsl(243_70%_58%)]',
    title: 'A 12-person panel',
    body: 'Seed and Series A investors, enterprise buyers or hiring managers. Each has a real background, an evaluation lens and a weight in the room.',
  },
  {
    icon: BarChart3,
    tint: 'bg-[hsl(32_95%_92%)] text-[hsl(28_85%_50%)]',
    title: 'A verdict in numbers',
    body: 'Weighted score, spread, proceed rate and the red flags that would kill the deal, with every critique tied to a quote from your deck.',
  },
  {
    icon: ScanSearch,
    tint: 'bg-[hsl(178_55%_90%)] text-[hsl(178_55%_34%)]',
    title: 'Deep analysis',
    body: 'One synthesis across all 12 reviews: where the panel agrees, where it splits, and the single blocker to fix first.',
  },
  {
    icon: MessagesSquare,
    tint: 'bg-[hsl(340_80%_94%)] text-[hsl(340_65%_55%)]',
    title: 'The defence room',
    body: 'Argue back. The panel only moves when you bring new evidence, so you rehearse the questions before the real meeting.',
  },
];

const steps = [
  { icon: Upload, title: 'Upload your deck', body: 'Drop a PDF or paste text. Scanned decks are read with OCR, and you correct the extracted text before anything runs.' },
  { icon: SlidersHorizontal, title: 'Choose the room', body: 'Pick the audience and how hard they should push: constructive, direct or brutal.' },
  { icon: Gavel, title: 'Hear the verdict, then defend it', body: 'Read every reviewer, study the synthesis, and argue your case for up to five rounds.' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { loadSampleReport } = useSession();
  const [rows, setRows] = useState<MockRow[]>([]);
  const [overall, setOverall] = useState<{ score: number; verdict: string } | null>(null);
  const [openingSample, setOpeningSample] = useState(false);

  // The hero mock shows the real saved sample run, so it never promises more than the product does.
  useEffect(() => {
    const panel = getPanelByKey('seed_investors');
    const fallback: MockRow[] = (panel?.personas || []).slice(0, 5).map((p) => ({ key: p.key, name: p.name, archetype: p.archetype, image: p.image }));
    setRows(fallback);
    fetch('/sample/airbnb-report.json')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((s) => {
        const byKey = new Map((panel?.personas || []).map((p) => [p.key, p]));
        const seen = new Set<string>();
        const picked: MockRow[] = [];
        for (const o of s.simulationOutputs) {
          // One per archetype reads better than two YC partners in a row.
          if (seen.has(o.persona_archetype)) continue;
          seen.add(o.persona_archetype);
          picked.push({ key: o.persona_key, name: o.persona_name, archetype: o.persona_archetype, image: byKey.get(o.persona_key)?.image, score: o.quantitative?.score });
          if (picked.length === 5) break;
        }
        setRows(picked);
        setOverall({ score: s.quantitativeAnalysis.aggregate_score, verdict: s.deepAnalysisJson?.strategic_verdict?.label || '' });
      })
      .catch(() => {});
  }, []);

  const openSample = async () => {
    setOpeningSample(true);
    try {
      await loadSampleReport();
      navigate('/app');
    } catch (e: any) {
      toast.error(e?.message || 'Could not open the sample report.');
      setOpeningSample(false);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-background/70 border-b border-white/60 dark:border-white/5">
        <div className="container max-w-6xl flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid place-items-center w-10 h-10 rounded-2xl bg-gradient-primary shadow-clay-btn">
              <Gavel className="w-5 h-5 text-white" />
            </span>
            <span className="font-display text-xl font-semibold">PitchJury</span>
            <span className="clay-pill !px-2.5 !py-0.5 text-[11px] font-semibold text-primary">Beta</span>
          </Link>
          <nav className="flex items-center gap-2 md:gap-6">
            <a href="#features" className="hidden md:inline text-muted-foreground hover:text-foreground transition-colors">Features</a>
            <a href="#how" className="hidden md:inline text-muted-foreground hover:text-foreground transition-colors">How it works</a>
            <ThemeToggle />
            <Button asChild>
              <Link to="/app">Open the jury room <ArrowRight /></Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="container max-w-6xl grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center py-16 md:py-24">
        <div className="space-y-7 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <span className="clay-pill text-muted-foreground">
            <span className="w-2 h-2 rounded-full bg-[hsl(152_55%_45%)]" /> 12 AI reviewers · open-weight model · free to run
          </span>
          <h1 className="text-5xl md:text-6xl font-bold leading-[1.05]">
            Face the toughest room
            <br />
            <span className="text-gradient">before the real one.</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
            PitchJury puts your deck in front of a panel of twelve AI investors, buyers or hiring managers. They read it independently, score it,
            quote it back at you, and then question you in a live defence, so the hardest questions reach you before the meeting does.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button size="lg" asChild>
              <Link to="/app">Review my deck <ArrowRight /></Link>
            </Button>
            <Button size="lg" variant="outline" onClick={openSample} disabled={openingSample}>
              {openingSample ? <Loader2 className="animate-spin" /> : <Sparkles className="text-primary" />}
              View a sample report
            </Button>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {['No sign-up', 'Runs on gpt-oss-120b (open weights)', 'Full verdict in about 4 minutes'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[hsl(152_55%_42%)]" /> {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Product mock */}
        <div className="clay p-0 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-1000">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-border/60">
            <span className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[hsl(0_80%_72%)]" />
              <span className="w-3 h-3 rounded-full bg-[hsl(45_90%_62%)]" />
              <span className="w-3 h-3 rounded-full bg-[hsl(140_55%_60%)]" />
            </span>
            <span className="flex-1 clay-inset !rounded-full px-4 py-1.5 text-xs font-mono text-muted-foreground truncate">
              pitchjury-zeta.vercel.app/report
            </span>
          </div>
          <div className="px-6 py-5 flex items-start justify-between gap-4 border-b border-border/60">
            <div>
              <p className="font-semibold">airbnb_pitch.pdf</p>
              <p className="text-xs text-muted-foreground">Seed Investors panel · Direct</p>
            </div>
            {overall && (
              <span className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold bg-[hsl(32_95%_92%)] text-[hsl(28_80%_42%)] shadow-clay-sm">
                {overall.verdict ? overall.verdict.toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'Verdict ready'}
              </span>
            )}
          </div>
          <div className="px-6 py-5 space-y-3">
            <div className="flex justify-between text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <span>The panel</span>
              {overall && <span className="text-[hsl(152_55%_38%)] normal-case tracking-normal">● Panel score {overall.score}/10</span>}
            </div>
            {rows.map((r) => (
              <div key={r.key} className="clay-sm flex items-center gap-4 px-4 py-3">
                <span className="w-11 h-11 rounded-xl overflow-hidden bg-black shrink-0 shadow-clay-sm">
                  {r.image && <img src={r.image} alt="" className="w-full h-full avatar-portrait" />}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold leading-tight truncate">{r.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{r.archetype}</p>
                </div>
                {typeof r.score === 'number' ? (
                  <span className="text-sm font-semibold tabular-nums">{r.score}/10</span>
                ) : (
                  <Circle className="w-5 h-5 text-muted-foreground/50" />
                )}
                {typeof r.score === 'number' && <CheckCircle2 className="w-5 h-5 text-[hsl(152_55%_42%)]" />}
              </div>
            ))}
            <div className="clay-sm flex items-center gap-4 px-4 py-3 opacity-80">
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-[hsl(243_78%_94%)] shadow-clay-sm">
                <Sparkles className="w-5 h-5 text-primary" />
              </span>
              <div className="flex-1">
                <p className="font-semibold leading-tight">+ 7 more reviewers, then synthesis</p>
                <p className="text-xs text-muted-foreground">Weighted score, red flags, deep analysis</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="container max-w-6xl py-16 md:py-24 scroll-mt-20">
        <p className="text-center text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">Features</p>
        <h2 className="text-center text-4xl md:text-5xl font-bold mt-3">Everything the room will ask</h2>
        <p className="text-center text-muted-foreground mt-4 max-w-2xl mx-auto">From the first read to the last hard question, PitchJury covers every stage of a pitch review.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-14">
          {features.map(({ icon: Icon, tint, title, body }) => (
            <div key={title} className="clay p-7 transition-transform duration-300 hover:-translate-y-1">
              <span className={`grid place-items-center w-14 h-14 rounded-2xl shadow-clay-sm ${tint}`}>
                <Icon className="w-6 h-6" />
              </span>
              <h3 className="text-lg font-semibold mt-6">{title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed mt-3">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="container max-w-6xl py-16 md:py-24 scroll-mt-20">
        <p className="text-center text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">How it works</p>
        <h2 className="text-center text-4xl md:text-5xl font-bold mt-3">From deck to verdict in minutes</h2>
        <div className="grid md:grid-cols-3 gap-6 mt-14">
          {steps.map(({ title, body }, i) => (
            <div key={title} className="clay p-7 flex gap-5">
              <span className="font-display text-5xl font-bold text-gradient leading-none">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed mt-2">{body}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="clay mt-16 p-10 md:p-14 text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-bold">Ready to hear what the room really thinks?</h2>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" asChild>
              <Link to="/app">Review my deck <ArrowRight /></Link>
            </Button>
            <Button size="lg" variant="outline" onClick={openSample} disabled={openingSample}>
              <Sparkles className="text-primary" /> View a sample report
            </Button>
          </div>
        </div>
      </section>

      <footer className="container max-w-6xl py-10 text-center text-sm text-muted-foreground">
        Built for the AI Agents for Founders Challenge · Runs on gpt-oss-120b, an open-weight model, via a free tier
      </footer>
    </div>
  );
}
