import { useEffect, useState } from 'react';
import { ShieldCheck, Target } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import type { Persona } from '@/lib/personas';

/** The run needs at least 60% of the panel (min 5) to respond, so keep a margin above that. */
const MIN_REVIEWERS = 6;

interface BriefPanelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panelLabel: string;
  personas: Persona[];
  harshness: string;
  wordCount: number;
  onApprove: (opts: { personaKeys: string[]; focus: string }) => void;
}

/**
 * Human checkpoint A: nothing is sent to the model until the founder has checked the
 * extracted text, chosen who sits on the panel, and optionally named what to stress-test.
 */
export default function BriefPanelDialog({ open, onOpenChange, panelLabel, personas, harshness, wordCount, onApprove }: BriefPanelDialogProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState('');

  useEffect(() => {
    if (open) setSelected(personas.map((p) => p.key));
  }, [open, personas]);

  const toggle = (key: string) =>
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const tooFew = selected.length < MIN_REVIEWERS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border-white/70 bg-card shadow-clay dark:border-white/5">
        <DialogHeader>
          <span className="clay-pill w-fit text-xs font-semibold text-primary">
            <ShieldCheck className="w-3.5 h-3.5" /> Checkpoint 1 of 2 · you approve before anything runs
          </span>
          <DialogTitle className="text-2xl font-display">Brief the {panelLabel} panel</DialogTitle>
          <DialogDescription>
            Your document ({wordCount.toLocaleString()} words) goes to each reviewer you keep below, at <b>{harshness}</b> intensity. Close this to fix the
            extracted text first if anything looks wrong.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Who sits on the panel</p>
            <p className={`text-xs ${tooFew ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
              {selected.length} of {personas.length} selected{tooFew ? ` · keep at least ${MIN_REVIEWERS}` : ''}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {personas.map((p) => {
              const on = selected.includes(p.key);
              return (
                <label
                  key={p.key}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 cursor-pointer transition-all ${
                    on ? 'bg-card shadow-clay-sm' : 'bg-muted/60 opacity-60'
                  }`}
                >
                  <Checkbox checked={on} onCheckedChange={() => toggle(p.key)} aria-label={`Include ${p.name}`} />
                  <span className="w-10 h-10 rounded-xl overflow-hidden bg-black shrink-0">
                    {p.image && <img src={p.image} alt="" className="w-full h-full avatar-portrait" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{p.name}</span>
                    <span className="block text-xs text-muted-foreground truncate">{p.role}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="stress-focus" className="text-sm font-semibold flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" /> What should the panel stress-test? <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="stress-focus"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            maxLength={300}
            className="min-h-[72px] font-sans"
            placeholder="e.g. Is our go-to-market believable for a $600K raise?"
          />
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Back to edit
          </Button>
          <Button disabled={tooFew} onClick={() => onApprove({ personaKeys: selected, focus })}>
            Approve and convene {selected.length} reviewers
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
