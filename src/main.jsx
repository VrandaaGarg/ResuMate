// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import App from "./App";
import "./index.css";
import { AuthProvider } from "./Contexts/AuthContext";
import ProfileProvider from "./Contexts/ProfileProvider";
import { ResumeDataProvider } from "./Contexts/ResumeDataContext";
import AppToaster from "./Components/AppToaster";
import PageLoader from "./Components/Loaders/PageLoader";

const PublicPortfolio = React.lazy(() => import("./Pages/PublicPortfolio"));

// Public links never mount the signed-in account, profile or résumé providers.
const publicRoutes = ["/u/:username", "/u/:username/project", "/u/:username/project/:projectSlug"].map((path) => ({
  path,
  element: (
    <React.Suspense fallback={<PageLoader />}>
      <PublicPortfolio />
    </React.Suspense>
  ),
}));

const router = createBrowserRouter([...publicRoutes, {
  path: "*",
  element: (
    <>
      <AuthProvider>
        <ProfileProvider>
          <ResumeDataProvider>
            <div className="overflow-x-clip [font-family:'Raleway',sans-serif]">
              <React.Suspense fallback={<PageLoader />}>
                <App />
              </React.Suspense>
            </div>
          </ResumeDataProvider>
        </ProfileProvider>
      </AuthProvider>
      <AppToaster />
    </>
  ),
}]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
