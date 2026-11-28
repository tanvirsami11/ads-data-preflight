import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLEAN_SAMPLE_CSV,
  CLEAN_SAMPLE_FILENAME,
  ISSUES_SAMPLE_CSV,
  ISSUES_SAMPLE_FILENAME,
  type SampleScenarioKind,
} from '../data/sampleDatasets';
import {
  buildDiagnosticCsv,
  buildDiagnosticJson,
  DEFAULT_VALIDATION_CONFIG,
  parseConversionFile,
  parseConversionText,
  runPreflightValidation,
  suggestFieldMappings,
  type DestinationFieldId,
  type FieldMappingMap,
  type FieldSuggestionInfo,
  type FileLoadError,
  type ImportWorkflow,
  type ParsedConversionDataset,
  type PreflightResult,
  type ValidationConfig,
} from '../engine';
import { triggerFileDownload } from '../utils/download';

export type UploadStatus = 'idle' | 'parsing' | 'ready' | 'error';

export interface UploadState {
  status: UploadStatus;
  fileName: string | null;
  fileSize: number | null;
  dataset: ParsedConversionDataset | null;
  error: FileLoadError | null;
}

const INITIAL_UPLOAD_STATE: UploadState = {
  status: 'idle',
  fileName: null,
  fileSize: null,
  dataset: null,
  error: null,
};

export interface ExportNotice {
  format: 'csv' | 'json';
  fileName: string;
  findingCount: number;
  timestamp: number;
}

async function executePreflightAsync(
  dataset: ParsedConversionDataset,
  mappings: FieldMappingMap,
  config: ValidationConfig
): Promise<PreflightResult> {
  // Offload large datasets (>= 500 rows) to a dedicated Web Worker when available in browser
  if (typeof Worker !== 'undefined' && dataset.rows.length >= 500) {
    try {
      return await new Promise<PreflightResult>((resolve, reject) => {
        const worker = new Worker(
          new URL('../workers/preflight.worker.ts', import.meta.url),
          { type: 'module' }
        );
        worker.onmessage = (e: MessageEvent<PreflightResult>) => {
          worker.terminate();
          resolve(e.data);
        };
        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.postMessage({ dataset, mappings, config });
      });
    } catch {
      return runPreflightValidation(dataset, mappings, config);
    }
  }

  return runPreflightValidation(dataset, mappings, config);
}

export function usePreflightWorkspace() {
  const [config, setConfig] = useState<ValidationConfig>({
    ...DEFAULT_VALIDATION_CONFIG,
  });
  const [uploadState, setUploadState] = useState<UploadState>(INITIAL_UPLOAD_STATE);
  const [mappings, setMappings] = useState<FieldMappingMap>({});
  const [suggestions, setSuggestions] = useState<FieldSuggestionInfo[]>([]);
  const [activeSample, setActiveSample] = useState<SampleScenarioKind | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [preflightResult, setPreflightResult] = useState<PreflightResult | null>(null);
  const [hasUnappliedChanges, setHasUnappliedChanges] = useState(false);

  const [selectedRowNumber, setSelectedRowNumber] = useState<number | null>(null);
  const [exportNotice, setExportNotice] = useState<ExportNotice | null>(null);

  const lockRef = useRef(false);

  useEffect(() => {
    return () => {
      lockRef.current = false;
    };
  }, []);

  const selectWorkflow = useCallback(
    (workflow: ImportWorkflow) => {
      setConfig((prev) => {
        const nextConfig: ValidationConfig = { ...prev, workflow };

        if (uploadState.dataset) {
          const { initialMappings, suggestions: nextSuggestions } = suggestFieldMappings(
            uploadState.dataset.headers,
            workflow
          );
          setMappings(initialMappings);
          setSuggestions(nextSuggestions);

          // If preflight was already run, immediately recompute for the newly selected workflow
          if (preflightResult) {
            const refreshed = runPreflightValidation(
              uploadState.dataset,
              initialMappings,
              nextConfig
            );
            setPreflightResult(refreshed);
            setHasUnappliedChanges(false);
            setSelectedRowNumber(null);
            setExportNotice(null);
          }
        }
        return nextConfig;
      });
    },
    [uploadState.dataset, preflightResult]
  );

  const uploadFile = useCallback(
    async (file: File) => {
      setActiveSample(null);
      setPreflightResult(null);
      setHasUnappliedChanges(false);
      setSelectedRowNumber(null);
      setExportNotice(null);
      setUploadState({
        status: 'parsing',
        fileName: file.name,
        fileSize: file.size,
        dataset: null,
        error: null,
      });

      await new Promise((r) => setTimeout(r, 0));

      const parsed = await parseConversionFile(file);
      if (parsed.ok) {
        const { initialMappings, suggestions: nextSuggestions } = suggestFieldMappings(
          parsed.dataset.headers,
          config.workflow
        );
        setMappings(initialMappings);
        setSuggestions(nextSuggestions);
        setUploadState({
          status: 'ready',
          fileName: parsed.dataset.fileName,
          fileSize: parsed.dataset.fileSize,
          dataset: parsed.dataset,
          error: null,
        });
      } else {
        setMappings({});
        setSuggestions([]);
        setUploadState({
          status: 'error',
          fileName: file.name,
          fileSize: file.size,
          dataset: null,
          error: parsed.error,
        });
      }
    },
    [config.workflow]
  );

  const loadSample = useCallback(
    (scenario: SampleScenarioKind) => {
      const csvText = scenario === 'clean' ? CLEAN_SAMPLE_CSV : ISSUES_SAMPLE_CSV;
      const fileName =
        scenario === 'clean' ? CLEAN_SAMPLE_FILENAME : ISSUES_SAMPLE_FILENAME;

      const parsed = parseConversionText(csvText, fileName);
      if (!parsed.ok) return;

      const { initialMappings, suggestions: nextSuggestions } = suggestFieldMappings(
        parsed.dataset.headers,
        config.workflow
      );
      const immediateResult = runPreflightValidation(
        parsed.dataset,
        initialMappings,
        config
      );

      setUploadState({
        status: 'ready',
        fileName: parsed.dataset.fileName,
        fileSize: parsed.dataset.fileSize,
        dataset: parsed.dataset,
        error: null,
      });
      setMappings(initialMappings);
      setSuggestions(nextSuggestions);
      setActiveSample(scenario);
      setPreflightResult(immediateResult);
      setHasUnappliedChanges(false);
      setSelectedRowNumber(null);
      setExportNotice(null);
    },
    [config]
  );

  const updateFieldMapping = useCallback(
    (destinationField: DestinationFieldId, sourceColumn: string | null) => {
      setMappings((prev) => {
        const next: FieldMappingMap = { ...prev };
        if (!sourceColumn) {
          delete next[destinationField];
        } else {
          // Ensure one source column isn't mapped to two conflicting destination fields unintentionally
          next[destinationField] = sourceColumn;
        }
        return next;
      });
      if (preflightResult) {
        setHasUnappliedChanges(true);
      }
    },
    [preflightResult]
  );

  const updateValidationSetting = useCallback(
    <K extends keyof Omit<ValidationConfig, 'workflow'>>(
      key: K,
      value: ValidationConfig[K]
    ) => {
      setConfig((prev) => ({ ...prev, [key]: value }));
      if (preflightResult) {
        setHasUnappliedChanges(true);
      }
    },
    [preflightResult]
  );

  const runPreflight = useCallback(async () => {
    if (lockRef.current || !uploadState.dataset) return;
    lockRef.current = true;
    setIsRunning(true);
    setExportNotice(null);

    await new Promise((r) => setTimeout(r, 0));

    try {
      const res = await executePreflightAsync(uploadState.dataset, mappings, config);
      setPreflightResult(res);
      setHasUnappliedChanges(false);
      setSelectedRowNumber(null);
    } finally {
      setIsRunning(false);
      lockRef.current = false;
    }
  }, [uploadState.dataset, mappings, config]);

  const resetWorkspace = useCallback(() => {
    setUploadState(INITIAL_UPLOAD_STATE);
    setMappings({});
    setSuggestions([]);
    setActiveSample(null);
    setPreflightResult(null);
    setHasUnappliedChanges(false);
    setSelectedRowNumber(null);
    setExportNotice(null);
    setConfig((prev) => ({
      ...DEFAULT_VALIDATION_CONFIG,
      workflow: prev.workflow,
    }));
  }, []);

  const downloadDiagnostics = useCallback(
    (format: 'csv' | 'json') => {
      if (!preflightResult) return;
      const artifact =
        format === 'csv'
          ? buildDiagnosticCsv(preflightResult)
          : buildDiagnosticJson(preflightResult);

      triggerFileDownload(
        artifact.content,
        artifact.fileName,
        format === 'csv'
          ? 'text/csv;charset=utf-8;'
          : 'application/json;charset=utf-8;'
      );
      setExportNotice({
        format,
        fileName: artifact.fileName,
        findingCount: artifact.findingCount,
        timestamp: Date.now(),
      });
    },
    [preflightResult]
  );

  const selectedRowDiagnostic =
    preflightResult && selectedRowNumber !== null
      ? preflightResult.rowDiagnostics.find((r) => r.rowNumber === selectedRowNumber) ?? null
      : null;

  return {
    config,
    uploadState,
    mappings,
    suggestions,
    activeSample,
    isRunning,
    preflightResult,
    hasUnappliedChanges,
    selectedRowNumber,
    selectedRowDiagnostic,
    exportNotice,
    selectWorkflow,
    uploadFile,
    loadSample,
    updateFieldMapping,
    updateValidationSetting,
    runPreflight,
    resetWorkspace,
    setSelectedRowNumber,
    downloadDiagnostics,
  };
}
