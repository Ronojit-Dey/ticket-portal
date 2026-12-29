import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import Overview from './pages/Overview';
import Activity from './pages/Activity';
import Tickets from './pages/Tickets';
import PageHeader from './components/PageHeader';
import { ReportProvider } from './state/ReportContext';
import { TicketDialogProvider } from './state/TicketDialogContext';
import Live from './pages/Live';

function NotFound() {
  return <PageHeader title="Page not found" subtitle="Use the navigation to get back." />;
}

export default function App() {
  return (
    <ReportProvider>
      <TicketDialogProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Overview />} />
            <Route path="activity" element={<Activity />} />
            <Route path="live" element={<Live />} />
            <Route path="tickets" element={<Tickets />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
      </TicketDialogProvider>
    </ReportProvider>
  );
}
