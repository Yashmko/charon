import { ArrowRight, BookOpen, CheckCircle2, Info, Upload } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { CharonMark, EditorialPlate } from '../components/Editorial';
import { formatBytes, MAX_IMPORT_BYTES } from '../core/report';

export function StartScreen({ onSample, onImport, onFile, onHelp, savedCount, onResume }: {
  onSample: () => void; onImport: () => void; onFile: (file: File) => void;
  onHelp: () => void; savedCount: number; onResume: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const drop = (event: DragEvent) => {
    event.preventDefault(); setDragging(false);
    const file = event.dataTransfer.files.item(0);
    if (file) onFile(file);
  };
  return <div className="ch-enter max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16"
    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
    onDrop={drop}>
    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center p-1"
      style={dragging ? { outline: '2px dashed var(--ch-forest)', outlineOffset: '10px', backgroundColor: 'var(--ch-forest-soft)' } : undefined}>
      <div className="md:col-span-5 flex justify-center md:justify-start order-1 md:order-2">
        <div className="w-[240px] sm:w-[290px] md:w-[310px] lg:w-[332px] max-w-full ch-crop-frame">
          <EditorialPlate variant="cover" size="hero" labelTop="CHARON STUDIO" title="API Authorization" sublabel="Report Analysis & Evidence" />
        </div>
      </div>
      <div className="md:col-span-7 space-y-6 order-2 md:order-1 max-w-xl">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs charon-mono uppercase tracking-[0.12em]" style={{ color: 'var(--ch-forest)' }}>
            <CharonMark size={18} /><span>CHARON · API Authorization Report Analysis</span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] lg:text-[40px] font-medium tracking-[-0.03em] leading-[1.1]">Understand who can access what.</h1>
          <p className="text-[15px] leading-relaxed" style={{ color: 'var(--ch-text-secondary)' }}>
            Open an existing API authorization report to inspect recorded evidence, review declared policies, and compare local reports over time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={onImport} className="px-5 py-2.5 text-sm font-semibold ch-btn-primary inline-flex items-center gap-2 min-h-11"><Upload size={16} aria-hidden="true" /> Import report</button>
          <button type="button" onClick={onSample} className="px-5 py-2.5 text-sm font-medium ch-btn-outline inline-flex items-center gap-2 min-h-11">Explore sample report <ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" onClick={onHelp} className="px-3.5 py-2.5 text-sm font-medium ch-btn-ghost inline-flex items-center gap-1.5 min-h-11" style={{ color: 'var(--ch-forest)' }}><BookOpen size={16} aria-hidden="true" /> How it works</button>
        </div>
        {savedCount > 0 && <button type="button" onClick={onResume} className="text-xs charon-mono inline-flex items-center gap-2 underline min-h-10" style={{ color: 'var(--ch-obs-fg)' }}>
          <CheckCircle2 size={14} aria-hidden="true" /> Resume {savedCount} saved {savedCount === 1 ? 'report' : 'reports'} on this device →
        </button>}
        <div className="border-t pt-5 space-y-3" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs" style={{ color: 'var(--ch-text-secondary)' }}>
            <span className="inline-flex items-center gap-2"><span className="w-3 h-0.5" style={{ backgroundColor: 'var(--ch-obs-fg)' }} /> Observed facts</span>
            <span className="inline-flex items-center gap-2"><span className="w-3 border-t-2 border-dashed" style={{ borderColor: 'var(--ch-der-fg)' }} /> Derived conclusions</span>
            <span className="inline-flex items-center gap-2"><Info size={14} aria-hidden="true" /> Report saving is off by default</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ch-text-muted)' }}>
            Charon report v2 JSON, up to {formatBytes(MAX_IMPORT_BYTES)}. Drop a file here or choose Import. No API calls, scanning, accounts, or remote processing; reports stay in this browser session unless you explicitly enable device storage.
          </p>
          <p className="text-[11px] charon-mono" style={{ color: 'var(--ch-der-fg)' }}>Built-in examples are synthetic, read-only evaluation reports.</p>
        </div>
      </div>
    </div>
  </div>;
}
