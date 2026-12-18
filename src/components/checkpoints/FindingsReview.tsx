import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, MessageSquareWarning, ShieldCheck, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useSession, type HumanReview, type HumanReviewItem, type ReviewDecision } from '@/contexts/SessionContext';

const OPTIONS: { value: ReviewDecision; label: string; icon: typeof Check; active: string }[] = [
  { value: 'accept', label: 'Accept', icon: Check, active: 'bg-[hsl(152_55%_92%)] text-[hsl(152_60%_28%)] dark:bg-[hsl(152_40%_20%)] dark:text-[hsl(152_60%_75%)]' },
  { value: 'dispute', label: 'Dispute', icon: X, active: 'bg-[hsl(0_85%_94%)] text-[hsl(0_65%_45%)] dark:bg-[hsl(0_40%_22%)] dark:text-[hsl(0_80%_78%)]' },
  { value: 'addressed', label: 'Already addressed', icon: MessageSquareWarning, active: 'bg-[hsl(32_95%_92%)] text-[hsl(28_80%_38%)] dark:bg-[hsl(32_40%_20%)] dark:text-[hsl(32_90%_72%)]' },
];

const scoreTint = (n: number) =>
  n >= 7 ? 'text-[hsl(152_55%_38%)]' : n >= 5 ? 'text-[hsl(32_85%_45%)]' : 'text-[hsl(0_70%_55%)]';

/**
 * Human checkpoint B: the run pauses after the persona reviews. The founder decides, for each
 * reviewer's sharpest objection, whether it stands, is disputed (with a rebuttal) or is already
 * addressed. Synthesis only runs once the founder confirms, and it must account for these calls.
 */
export default function FindingsReview() {
  const { session, finalizeReport } = useSession();
  const outputs = session.simulationOutputs;
  const prefill = useMemo(
    () => new Map((session.humanReview?.items || []).map((i) => [i.persona_key, i])),
    [session.humanReview],
  );
  const [items, setItems] = useState<HumanReviewItem[]>(() =>
    outputs.map((o) => {
      const pre = prefill.get(o.persona_key);
      return {
        persona_key: o.persona_key,
        persona_name: o.persona_name,
        persona_archetype: o.persona_archetype,
        objection: o.qualitative?.sharpest_objection?.objection || o.qualitative?.verdict || '',
        decision: pre?.decision || 'accept',
        note: pre?.note || '',
      };
    }),
  );
  const imageByKey = useMemo(() => new Map(session.activePersonas.map((p) => [p.key, p.image])), [session.activePersonas]);

  const update = (key: string, patch: Partial<HumanReviewItem>) =>
    setItems((prev) => prev.map((i) => (i.persona_key === key ? { ...i, ...patch } : i)));

  const counts = {
    accept: items.filter((i) => i.decision === 'accept').length,
    dispute: items.filter((i) => i.decision === 'dispute').length,
    addressed: items.filter((i) => i.decision === 'addressed').length,
  };
  const missingRebuttal = items.filter((i) => i.decision === 'dispute' && !i.note.trim());

  const confirm = async () => {
    if (missingRebuttal.length) {
      toast.error(`Add a rebuttal for ${missingRebuttal.map((i) => i.persona_name).join(', ')}. A dispute needs a reason.`);
      return;
    }
    const review: HumanReview = { focus: session.stressTestFocus, items, reviewed_at: new Date().toISOString() };
    try {
      await finalizeReport(review);
    } catch (e: any) {
      toast.error(e?.message || 'Synthesis failed. Your review is kept; try again.');
    }
  };

  return (
    <div className="container max-w-5xl py-12 space-y-8 animate-in fade-in duration-500 pb-40">
      <div className="text-center space-y-4">
        <span className="clay-pill text-xs font-semibold text-primary">
          <ShieldCheck className="w-3.5 h-3.5" /> Checkpoint 2 of 2 · you decide what counts
        </span>
        <h1 className="text-4xl md:text-5xl font-bold text-balance">
          Review the panel&apos;s <span className="text-gradient">findings</span>
        </h1>
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto text-pretty">
          {outputs.length} reviewers have read your document. Nothing has been scored yet. For each sharpest objection, tell the panel whether it stands. The
          final verdict has to account for every dispute, and the defence room opens on them.
        </p>
        {session.stressTestFocus && (
          <p className="text-sm text-muted-foreground">
            You asked them to stress-test: <span className="font-medium text-foreground">“{session.stressTestFocus}”</span>
          </p>
        )}
        {session.isSample && (
          <p className="clay-sm inline-block px-4 py-2 text-sm text-muted-foreground">
            <Sparkles className="inline w-4 h-4 text-primary mr-1" />
            Sample run: these decisions are fixed and match the synthesis saved for them, so no AI credits are used. Upload your own deck to make your own calls.
          </p>
        )}
      </div>

      <div className="space-y-4">
        {outputs.map((o) => {
          const item = items.find((i) => i.persona_key === o.persona_key)!;
          const score = o.quantitative?.score;
          return (
            <div key={o.persona_key} className="clay p-5 md:p-6">
              <div className="flex items-start gap-4">
                <span className="w-14 h-14 rounded-2xl overflow-hidden bg-black shrink-0 shadow-clay-sm">
                  {imageByKey.get(o.persona_key) && (
                    <img src={imageByKey.get(o.persona_key)} alt="" className="w-full h-full avatar-portrait" />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="font-semibold">{o.persona_name}</p>
                      <p className="text-xs text-muted-foreground">{o.persona_role || o.persona_archetype}</p>
                    </div>
                    {typeof score === 'number' && (
                      <span className={`font-display text-2xl font-bold tabular-nums ${scoreTint(score)}`}>
                        {score}
                        <span className="text-sm text-muted-foreground font-sans">/10</span>
                      </span>
                    )}
                  </div>
                  {o.qualitative?.sharpest_objection?.quote && (
                    <blockquote className="mt-3 clay-inset px-4 py-2.5 text-sm italic text-muted-foreground">
                      “{o.qualitative.sharpest_objection.quote}”
                    </blockquote>
                  )}
                  <p className="mt-3 text-[15px] leading-relaxed">{item.objection}</p>

                  <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={`Your decision on ${o.persona_name}'s objection`}>
                    {OPTIONS.map(({ value, label, icon: Icon, active }) => {
                      const on = item.decision === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={session.isSample}
                          onClick={() => update(o.persona_key, { decision: value })}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                            on ? `${active} shadow-clay-sm` : 'bg-muted/70 text-muted-foreground enabled:hover:text-foreground disabled:opacity-50'
                          }`}
                        >
                          <Icon className="w-4 h-4" /> {label}
                        </button>
                      );
                    })}
                  </div>
                  {item.decision !== 'accept' && (
                    <Textarea
                      value={item.note}
                      onChange={(e) => update(o.persona_key, { note: e.target.value })}
                      maxLength={400}
                      readOnly={session.isSample}
                      className="mt-3 min-h-[70px] font-sans"
                      placeholder={
                        item.decision === 'dispute'
                          ? 'Your rebuttal: what evidence or context does the reviewer miss?'
                          : 'Where does the document already address this? (optional)'
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="fixed bottom-6 inset-x-0 z-40 px-4">
        <div className="clay max-w-3xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">{counts.accept}</b> accepted · <b className="text-foreground">{counts.dispute}</b> disputed ·{' '}
            <b className="text-foreground">{counts.addressed}</b> already addressed
          </p>
          <Button size="lg" onClick={confirm} disabled={session.isLoading}>
            {session.isLoading ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
            Confirm review and get the verdict
          </Button>
        </div>
      </div>
    </div>
  );
}
