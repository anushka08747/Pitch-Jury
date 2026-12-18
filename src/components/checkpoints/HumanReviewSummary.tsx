import { ShieldCheck } from 'lucide-react';
import type { HumanReview, QuantitativeAnalysis } from '@/contexts/SessionContext';

const TAG: Record<string, { label: string; cls: string }> = {
  accept: { label: 'Accepted', cls: 'bg-[hsl(152_55%_92%)] text-[hsl(152_60%_28%)] dark:bg-[hsl(152_40%_20%)] dark:text-[hsl(152_60%_75%)]' },
  dispute: { label: 'Disputed', cls: 'bg-[hsl(0_85%_94%)] text-[hsl(0_65%_45%)] dark:bg-[hsl(0_40%_22%)] dark:text-[hsl(0_80%_78%)]' },
  addressed: { label: 'Already addressed', cls: 'bg-[hsl(32_95%_92%)] text-[hsl(28_80%_38%)] dark:bg-[hsl(32_40%_20%)] dark:text-[hsl(32_90%_72%)]' },
};

type Ruling = NonNullable<QuantitativeAnalysis['founder_review_response']>[number];

/** Shows what the founder decided at the human checkpoints and how the panel ruled, so the report is auditable. */
export default function HumanReviewSummary({ review, rulings }: { review: HumanReview | null; rulings?: Ruling[] }) {
  if (!review || !review.items.length) return null;
  const rulingFor = (name: string) => rulings?.find((r) => r.persona_name === name);
  const contested = review.items.filter((i) => i.decision !== 'accept');
  const accepted = review.items.length - contested.length;
  return (
    <section className="clay p-6 md:p-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" /> Your review
        </h2>
        <p className="text-sm text-muted-foreground">
          {accepted} accepted · {review.items.filter((i) => i.decision === 'dispute').length} disputed ·{' '}
          {review.items.filter((i) => i.decision === 'addressed').length} already addressed
        </p>
      </div>
      {review.focus && (
        <p className="text-sm">
          <span className="text-muted-foreground">Stress-test focus:</span> “{review.focus}”
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        The verdict was written after your review. The panel checked each dispute against your document: where the document backs you, the objection was dropped; where it doesn't, the objection stands.
      </p>
      {contested.length > 0 && (
        <ul className="space-y-3">
          {contested.map((i) => (
            <li key={i.persona_key} className="clay-inset px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TAG[i.decision].cls}`}>{TAG[i.decision].label}</span>
                <span className="text-sm font-semibold">{i.persona_name}</span>
              </div>
              <p className="text-sm">{i.objection}</p>
              {i.note.trim() && <p className="text-sm text-muted-foreground">Your note: {i.note}</p>}
              {rulingFor(i.persona_name) && (
                <p className="text-sm">
                  <span className={`font-semibold ${rulingFor(i.persona_name)!.outcome === 'founder_correct' ? 'text-[hsl(var(--good))]' : 'text-[hsl(var(--bad))]'}`}>
                    {rulingFor(i.persona_name)!.outcome === 'founder_correct' ? 'Panel ruling: you were right. ' : 'Panel ruling: objection stands. '}
                  </span>
                  <span className="text-muted-foreground">{rulingFor(i.persona_name)!.ruling}</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
