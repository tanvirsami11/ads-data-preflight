import { Sparkles } from 'lucide-react';
import {
  DESTINATION_FIELDS,
  type DestinationFieldId,
  type FieldMappingMap,
  type FieldSuggestionInfo,
  type ImportWorkflow,
  type ParsedConversionDataset,
} from '../engine';

interface FieldMapperProps {
  workflow: ImportWorkflow;
  dataset: ParsedConversionDataset | null;
  mappings: FieldMappingMap;
  suggestions: FieldSuggestionInfo[];
  onUpdateMapping: (field: DestinationFieldId, column: string | null) => void;
}

export function FieldMapper({
  workflow,
  dataset,
  mappings,
  suggestions,
  onUpdateMapping,
}: FieldMapperProps) {
  const applicableFields = DESTINATION_FIELDS.filter((f) => f.workflows.includes(workflow));
  const selectableHeaders = dataset
    ? dataset.headers.filter((h) => h.trim() !== '')
    : [];

  return (
    <section aria-labelledby="field-mapper-heading" className="mt-5 card-surface p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div>
          <span className="text-[12px] font-semibold text-brand">Step 3</span>
          <h2 id="field-mapper-heading" className="text-[18px] font-semibold text-ink m-0 mt-0.5">
            Map source columns to Google Ads Data Manager fields
          </h2>
          <p className="mt-1 text-[13px] text-ink-secondary m-0">
            Exact standard headers are paired automatically; uncertain column hints remain unconfirmed until you select them.
          </p>
        </div>

        {!dataset && (
          <span className="text-[12px] text-ink-muted self-start">
            Upload a file or load a sample to configure mappings
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {applicableFields.map((spec) => {
          const reqLevel = spec.requirementByWorkflow[workflow] ?? 'optional';
          const selectedCol = mappings[spec.id] ?? '';
          const suggestion = suggestions.find((s) => s.destinationField === spec.id);
          const hasUncertainHint =
            dataset &&
            !selectedCol &&
            suggestion?.confidence === 'uncertain' &&
            suggestion.suggestedColumn;

          const reqBadge =
            reqLevel === 'required' ? (
              <span className="px-2 py-0.5 badge-radius bg-danger-surface text-danger-ink border border-danger-line text-[11px] font-semibold">
                Required
              </span>
            ) : reqLevel === 'conditional' ? (
              <span className="px-2 py-0.5 badge-radius bg-warning-surface text-warning-ink border border-warning-line text-[11px] font-semibold">
                {workflow === 'OFFLINE_CONVERSION_IMPORT'
                  ? 'Click ID (1+ required)'
                  : 'User ID (1+ required)'}
              </span>
            ) : (
              <span className="px-2 py-0.5 badge-radius bg-neutral-surface text-neutral-ink border border-line text-[11px] font-medium">
                Optional
              </span>
            );

          return (
            <div
              key={spec.id}
              className="p-3.5 rounded-[10px] bg-surface-secondary border border-line flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`map-field-${spec.id}`}
                    className="text-[13px] font-semibold text-ink"
                  >
                    {spec.label}
                  </label>
                  {reqBadge}
                </div>
                <p className="mt-1 text-[12px] text-ink-secondary leading-relaxed m-0">
                  {spec.description}
                </p>
              </div>

              <div>
                <select
                  id={`map-field-${spec.id}`}
                  value={selectedCol}
                  disabled={!dataset}
                  onChange={(e) =>
                    onUpdateMapping(spec.id, e.target.value === '' ? null : e.target.value)
                  }
                  className="w-full h-9 px-2.5 control-radius bg-surface border border-line-strong text-[13px] text-ink disabled:bg-surface-secondary disabled:text-ink-muted disabled:cursor-not-allowed"
                >
                  <option value="">
                    {dataset ? '— Not mapped —' : 'Upload file first'}
                  </option>
                  {selectableHeaders.map((h, i) => (
                    <option key={`${h}-${i}`} value={h}>
                      {h}
                    </option>
                  ))}
                </select>

                {hasUncertainHint && suggestion?.suggestedColumn && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[12px]">
                    <Sparkles className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                    <span className="text-ink-secondary">Possible column:</span>
                    <button
                      type="button"
                      onClick={() => onUpdateMapping(spec.id, suggestion.suggestedColumn)}
                      className="px-2 py-0.5 badge-radius bg-brand-subtle text-brand border border-brand/30 font-mono text-[11px] font-semibold hover:bg-brand hover:text-white transition cursor-pointer"
                    >
                      Use "{suggestion.suggestedColumn}"
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
