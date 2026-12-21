// src/Layouts/HomeLayout.jsx
import { Link, Outlet, useLocation } from "react-router-dom";
import { HiArrowLeft } from "react-icons/hi2";
import Navbar from "../Components/Navbar";
import Footer from "../Components/Footer";
import Brand from "../Components/Brand";
import "./landing.css";
import "./public.css";

// Auth routes (/login, /signup, ...): brand header with a way home, no footer.
const AuthLayout = () => (
  <div className="pub-shell">
    <a
      href="#main"
      className="pub-skip"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById("main")?.focus();
      }}
    >
      Skip to content
    </a>
    <header className="pub-header">
      <div className="pub-bar">
        <Link to="/" className="pub-home" aria-label="ResuMate home">
          <Brand size="lg" />
        </Link>
        <Link to="/" className="pub-back">
          <HiArrowLeft aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </header>

    <main id="main" className="pub-main" tabIndex={-1}>
      <Outlet />
    </main>
  </div>
);

const HomeLayout = () => {
  const { pathname } = useLocation();
  if (pathname !== "/") return <AuthLayout />;

  return (
    <div className="landing" id="top">
      <a className="pub-skip" href="#main">Skip to content</a>
      <Navbar />

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <Footer />
    </div>
  );
};

export default HomeLayout;
