import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { Spinner } from "../components/ui";
import { LoginPage } from "../features/auth/pages";
import { Landing } from "../features/landing/Landing";
import { useBootstrapSession } from "../features/auth/hooks";
import { AdminUsers, SuperAdminOnly } from "../features/admin/AdminUsers";
import { BrandDetail } from "../features/brands/BrandDetail";
import { BrandsPage } from "../features/brands/BrandsPage";
import { MediaPage } from "../features/media/MediaPage";
import { CompetitorAi } from "../features/ai/CompetitorAi";
import { DailyWorkspace } from "../features/modules/DailyWorkspace";
import { CampaignsPage, IdeasPage, NotesPage, ReferencesPage, ResearchPage, StrategiesPage, TasksPage } from "../features/modules/pages";
import { StudioPage } from "../features/ai/StudioPage";
import { CalendarDetail } from "../features/calendar/CalendarDetail";
import { CalendarsHome } from "../features/calendar/CalendarsHome";
import { Overview } from "../features/dashboard/Overview";
import { Settings } from "../features/settings/Settings";
import { Access } from "../features/team/Access";
import { Team } from "../features/team/Team";
import { useWorkspaces } from "../features/workspace/hooks";
import { CreateWorkspacePage } from "../features/workspace/pages";
import { ApiError } from "../services/api";
import { useAuth } from "../store/auth";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2, refetchOnWindowFocus: false } },
});

const Loading = () => <div className="grid min-h-screen place-items-center"><Spinner /></div>;

export function Protected() {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return loc.pathname === "/" ? <Landing /> : <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />; // visitors see the landing page at /, everything else asks them to sign in
  return <Outlet />;
}

function PublicOnly() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

/** Signed-in users with no workspace go to onboarding; everyone else gets the shell. */
function RequireWorkspace() {
  const { data, isLoading, isError } = useWorkspaces();
  const superAdmin = useAuth((s) => s.user?.is_super_admin); // a Super Admin may operate without owning a workspace
  if (isLoading) return <Loading />;
  if (isError) return <p className="p-8 text-center text-red-700">Couldn't load your workspaces. Refresh to try again.</p>;
  return data?.length || superAdmin ? <AppShell /> : <Navigate to="/workspaces/new" replace />;
}

export function AppRoutes() {
  useBootstrapSession();
  return (
    <Routes>
      <Route path="/welcome" element={<Landing />} />
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<Protected />}>
        <Route path="/workspaces/new" element={<CreateWorkspacePage />} />
        <Route element={<RequireWorkspace />}>
          <Route index element={<DailyWorkspace />} />
          <Route path="/overview" element={<Overview />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/references" element={<ReferencesPage />} />
          <Route path="/strategies" element={<StrategiesPage />} />
          <Route path="/ideas" element={<IdeasPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/campaigns" element={<CampaignsPage />} />
          <Route path="/admin" element={<SuperAdminOnly><AdminUsers /></SuperAdminOnly>} />
          <Route path="/brands" element={<BrandsPage />} />
          <Route path="/brands/:id" element={<BrandDetail />} />
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/competitors/:mode" element={<CompetitorAi />} />
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/calendar" element={<CalendarsHome />} />
          <Route path="/calendar/:id" element={<CalendarDetail />} />
          <Route path="/media" element={<MediaPage />} />
          <Route path="/team" element={<Team />} />
          <Route path="/settings/access" element={<Access />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter><AppRoutes /></BrowserRouter>
    </QueryClientProvider>
  );
}
