import { lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import HomeLayout from "./Layouts/HomeLayout";
import DashboardLayout from "./Layouts/DashboardLayout";
import ProtectedRoute from "./Contexts/ProtectedRoute";

// Each page is its own chunk, so a visit only downloads the page it opens.
const pageLoaders = {
  "/": () => import("./Pages/Home"),
  "/login": () => import("./Pages/Login"),
  "/signup": () => import("./Pages/Signup"),
  "/forgot-password": () => import("./Pages/ForgetPassword"),
  "/reset-password": () => import("./Pages/ResetPassword"),
  "/dashboard": () => import("./Pages/Dashboard"),
  "/profile": () => import("./Pages/Profile"),
  "/resume-form": () => import("./Pages/ResumeForm"),
  "/resume": () => import("./Pages/Resume"),
  "/portfolio": () => import("./Pages/Portfolio"),
  "/templates": () => import("./Pages/Templates"),
  "/job-fit-analyzer": () => import("./Pages/JobFitAnalyzer"),
  "/ats-checker": () => import("./Pages/ATSCompatibilityChecker"),
};

// Start the opened page's download now, alongside sign-in and data loading.
// A failure here is reported when the page itself loads.
pageLoaders[window.location.pathname.replace(/(.)\/+$/, "$1")]?.().catch(() => {});

const RELOAD_KEY = "resumate:chunk-reload";

// After a deploy, an open tab may ask for page files that no longer exist: reload once to get the new version.
const lazyPage = (load) =>
  lazy(() =>
    load().then(
      (page) => {
        sessionStorage.removeItem(RELOAD_KEY);
        return page;
      },
      (error) => {
        if (sessionStorage.getItem(RELOAD_KEY)) throw error;
        sessionStorage.setItem(RELOAD_KEY, "1");
        window.location.reload();
        return new Promise(() => {});
      }
    )
  );

const Home = lazyPage(pageLoaders["/"]);
const Login = lazyPage(pageLoaders["/login"]);
const Signup = lazyPage(pageLoaders["/signup"]);
const ForgotPassword = lazyPage(pageLoaders["/forgot-password"]);
const ResetPassword = lazyPage(pageLoaders["/reset-password"]);
const Dashboard = lazyPage(pageLoaders["/dashboard"]);
const Profile = lazyPage(pageLoaders["/profile"]);
const ResumeForm = lazyPage(pageLoaders["/resume-form"]);
const Resume = lazyPage(pageLoaders["/resume"]);
const Portfolio = lazyPage(pageLoaders["/portfolio"]);
const Templates = lazyPage(pageLoaders["/templates"]);
const JobFitAnalyzer = lazyPage(pageLoaders["/job-fit-analyzer"]);
const ATSCompatibilityChecker = lazyPage(pageLoaders["/ats-checker"]);

const homeTitle = document.title;
const pageTitles = {
  "/login": "Sign in",
  "/signup": "Create account",
  "/forgot-password": "Reset your password",
  "/reset-password": "Choose a new password",
  "/dashboard": "Overview",
  "/profile": "Profile",
  "/resume-form": "Edit content",
  "/resume": "Design & export",
  "/portfolio": "My portfolio",
  "/templates": "Templates",
  "/job-fit-analyzer": "Job fit analyzer",
  "/ats-checker": "ATS check",
};

const App = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const title = pageTitles[pathname.replace(/\/+$/, "")];
    document.title = title ? `${title} · ResuMate` : homeTitle;
  }, [pathname]);

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<HomeLayout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* Protected Routes - no /dashboard prefix */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/resume-form" element={<ResumeForm />} />
        <Route path="/resume" element={<Resume />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/job-fit-analyzer" element={<JobFitAnalyzer />} />
        <Route path="/ats-checker" element={<ATSCompatibilityChecker />} />

        <Route path="/templates" element={<Templates />} />
      </Route>
    </Routes>
  );
};

export default App;
