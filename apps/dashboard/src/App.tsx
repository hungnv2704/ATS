import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Spinner } from '@/components/ui';

const Overview = lazy(() => import('@/pages/Overview'));
const Requisitions = lazy(() => import('@/pages/Requisitions'));
const Jobs = lazy(() => import('@/pages/Jobs'));
const Kanban = lazy(() => import('@/pages/Kanban'));
const Interviews = lazy(() => import('@/pages/Interviews'));
const Offers = lazy(() => import('@/pages/Offers'));
const TalentHub = lazy(() => import('@/pages/TalentHub'));
const Cms = lazy(() => import('@/pages/Cms'));
const Reports = lazy(() => import('@/pages/Reports'));
const Admin = lazy(() => import('@/pages/Admin'));

export default function App() {
  return (
    <Layout>
      <Suspense
        fallback={
          <div className="flex justify-center py-24">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/requisitions" element={<Requisitions />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/candidates" element={<Kanban />} />
          <Route path="/interviews" element={<Interviews />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/talent" element={<TalentHub />} />
          <Route path="/cms" element={<Cms />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
