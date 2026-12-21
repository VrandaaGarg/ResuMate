import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { HiBars3, HiXMark } from "react-icons/hi2";
import { useAuth } from "../Contexts/AuthContext";
import AccountMenu from "./AccountMenu";
import Brand from "./Brand";

export default function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);

  return (
    <header className="lp-bar lp-width"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current.focus();
        }
      }}>
      <a href="#top" aria-label="ResuMate home" onClick={() => setOpen(false)}><Brand size="lg" /></a>
      <button className="lp-toggle" ref={toggle} aria-expanded={open} aria-controls="site-links"
        aria-label="Navigation menu" onClick={() => setOpen(!open)}>
        {open ? <HiXMark /> : <HiBars3 />}
      </button>
      <nav id="site-links" aria-label="Main" data-open={open} onClick={() => setOpen(false)}>
        <a href="#templates">Templates</a>
        <a href="#tools">How it works</a>
        <a href="#faq">FAQ</a>
      </nav>
      <div className="lp-account">
        {user ? <AccountMenu variant="header" /> : <>
          <Link to="/login">Sign in</Link>
          <Link className="lp-btn lp-small" to="/signup" state={{ next: "/resume-form" }}>Get started</Link>
        </>}
      </div>
    </header>
  );
}
