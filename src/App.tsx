import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { AccidentsPage } from './pages/AccidentsPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { FleetOverviewPage } from './pages/FleetOverviewPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { VehicleHistoryPage } from './pages/VehicleHistoryPage';
import { AnalysisPage } from './pages/AnalysisPage';
import { DataSourcesPage } from './pages/DataSourcesPage';
import { ReportsPage } from './pages/ReportsPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<AccidentsPage />} />
            <Route path="/explorer" element={<ExplorerPage />} />
            <Route path="/fleet" element={<FleetOverviewPage />} />
            <Route path="/diagnostics" element={<DiagnosticsPage />} />
            <Route path="/history" element={<VehicleHistoryPage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/sources" element={<DataSourcesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
