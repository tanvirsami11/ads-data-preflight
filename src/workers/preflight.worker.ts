import {
  runPreflightValidation,
  type FieldMappingMap,
  type ParsedConversionDataset,
  type ValidationConfig,
} from '../engine';

export interface PreflightWorkerRequest {
  dataset: ParsedConversionDataset;
  mappings: FieldMappingMap;
  config: ValidationConfig;
}

self.onmessage = (event: MessageEvent<PreflightWorkerRequest>) => {
  const { dataset, mappings, config } = event.data;
  const result = runPreflightValidation(dataset, mappings, config);
  self.postMessage(result);
};
