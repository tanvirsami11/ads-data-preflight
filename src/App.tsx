import { AuditOffer } from './components/AuditOffer';
import { AppFooter } from './components/AppFooter';
import { AppHeader } from './components/AppHeader';
import { DocumentationSection } from './components/DocumentationSection';
import { ExportPanel } from './components/ExportPanel';
import { FAQSection } from './components/FAQSection';
import { FieldMapper } from './components/FieldMapper';
import { FileUploader } from './components/FileUploader';
import { FindingDetailDrawer } from './components/FindingDetailDrawer';
import { FindingsTable } from './components/FindingsTable';
import { HeroSection } from './components/HeroSection';
import { ValidationSettings } from './components/ValidationSettings';
import { ValidationSummary } from './components/ValidationSummary';
import { WorkflowSelector } from './components/WorkflowSelector';
import { usePreflightWorkspace } from './hooks/usePreflightWorkspace';

export function App() {
  const ws = usePreflightWorkspace();

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <AppHeader />

      <main className="flex-1 workspace-container pb-8">
        <HeroSection />

        <WorkflowSelector
          workflow={ws.config.workflow}
          onSelectWorkflow={ws.selectWorkflow}
        />

        <FileUploader
          uploadState={ws.uploadState}
          activeSample={ws.activeSample}
          onSelectFile={ws.uploadFile}
          onLoadSample={ws.loadSample}
          onReset={ws.resetWorkspace}
        />

        <FieldMapper
          workflow={ws.config.workflow}
          dataset={ws.uploadState.dataset}
          mappings={ws.mappings}
          suggestions={ws.suggestions}
          onUpdateMapping={ws.updateFieldMapping}
        />

        <ValidationSettings
          config={ws.config}
          hasDataset={ws.uploadState.dataset !== null}
          isRunning={ws.isRunning}
          hasResults={ws.preflightResult !== null}
          hasUnappliedChanges={ws.hasUnappliedChanges}
          onUpdateSetting={ws.updateValidationSetting}
          onRunPreflight={ws.runPreflight}
          onReset={ws.resetWorkspace}
        />

        {ws.preflightResult && (
          <div id="preflight-results">
            <ValidationSummary
              summary={ws.preflightResult.summary}
              datasetAndHeaderFindings={ws.preflightResult.datasetAndHeaderFindings}
            />

            <FindingsTable
              result={ws.preflightResult}
              selectedRowNumber={ws.selectedRowNumber}
              onSelectRow={ws.setSelectedRowNumber}
            />

            <ExportPanel
              result={ws.preflightResult}
              exportNotice={ws.exportNotice}
              onDownload={ws.downloadDiagnostics}
            />
          </div>
        )}

        <AuditOffer />
        <DocumentationSection />
        <FAQSection />
      </main>

      <AppFooter />

      {ws.preflightResult && (
        <FindingDetailDrawer
          row={ws.selectedRowDiagnostic}
          onClose={() => ws.setSelectedRowNumber(null)}
        />
      )}
    </div>
  );
}

export default App;
