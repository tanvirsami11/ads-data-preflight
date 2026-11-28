import { MousePointerClick, UserCheck } from 'lucide-react';
import type { ImportWorkflow } from '../engine';

interface WorkflowSelectorProps {
  workflow: ImportWorkflow;
  onSelectWorkflow: (workflow: ImportWorkflow) => void;
}

const WORKFLOW_OPTIONS: {
  id: ImportWorkflow;
  stepBadge: string;
  title: string;
  description: string;
  keyRequirements: string;
}[] = [
  {
    id: 'OFFLINE_CONVERSION_IMPORT',
    stepBadge: 'Workflow A',
    title: 'Offline Conversion Import',
    description:
      'Validate click-attributed conversion uploads matched using GCLID, GBRAID, or WBRAID click identifiers.',
    keyRequirements:
      'Checks click ID integrity, conversion timestamp + timezone, ISO 4217 currency, event_source, lookback chronology, and duplicate events.',
  },
  {
    id: 'ENHANCED_CONVERSIONS_FOR_LEADS',
    stepBadge: 'Workflow B',
    title: 'Enhanced Conversions for Leads',
    description:
      'Validate first-party lead conversion files matched using customer email addresses and/or phone numbers.',
    keyRequirements:
      'Checks plain-text email & strict E.164 phone formatting or 64-char SHA-256 hex digests, conversion timestamp, optional click IDs, and duplicates.',
  },
];

export function WorkflowSelector({ workflow, onSelectWorkflow }: WorkflowSelectorProps) {
  return (
    <section aria-labelledby="workflow-selector-heading" className="card-surface p-5 sm:p-6">
      <div>
        <span className="text-[12px] font-semibold text-brand">Step 1</span>
        <h2 id="workflow-selector-heading" className="text-[18px] font-semibold text-ink m-0 mt-0.5">
          Choose the Google Ads Data Manager import workflow
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary m-0">
          Validation rules, required columns, and identifier checks adapt strictly to your selected upload workflow.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-labelledby="workflow-selector-heading"
        className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {WORKFLOW_OPTIONS.map((opt) => {
          const isSelected = workflow === opt.id;
          const Icon = opt.id === 'OFFLINE_CONVERSION_IMPORT' ? MousePointerClick : UserCheck;

          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-testid={`workflow-option-${opt.id}`}
              onClick={() => onSelectWorkflow(opt.id)}
              className={`text-left p-4 rounded-[12px] border transition cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'border-brand bg-brand-subtle/55'
                  : 'border-line bg-surface-secondary hover:border-line-strong'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-ink">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isSelected ? 'text-brand' : 'text-ink-secondary'}`}
                      aria-hidden="true"
                    />
                    {opt.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 badge-radius text-[11px] font-semibold border shrink-0 whitespace-nowrap ${
                      isSelected
                        ? 'bg-brand text-white border-brand'
                        : 'bg-surface text-ink-secondary border-line'
                    }`}
                  >
                    {isSelected ? 'Selected' : opt.stepBadge}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-ink-secondary leading-relaxed m-0">
                  {opt.description}
                </p>
              </div>

              <p className="text-[12px] text-ink-muted m-0 pt-2.5 border-t border-line">
                {opt.keyRequirements}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
