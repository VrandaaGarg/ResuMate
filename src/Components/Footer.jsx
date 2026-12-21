import { FaGithub, FaLinkedin } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { SiPeerlist } from "react-icons/si";
import Brand from "./Brand";

const hidden = { "aria-hidden": true, focusable: "false" };
const socials = [
  { name: "Peerlist", label: "Vranda Garg on Peerlist", href: "https://peerlist.io/vrandagarg", icon: <SiPeerlist {...hidden} /> },
  { name: "GitHub", label: "ResuMate source code on GitHub", href: "https://github.com/VrandaaGarg/ResuMate", icon: <FaGithub {...hidden} /> },
  { name: "X", label: "Vranda Garg on X (Twitter)", href: "https://x.com/vrandagarg", icon: <FaXTwitter {...hidden} /> },
  { name: "LinkedIn", label: "Vranda Garg on LinkedIn", href: "https://www.linkedin.com/in/vrandagarg/", icon: <FaLinkedin {...hidden} /> },
];

export default function Footer() {
  return (
    <footer className="lp-width lp-foot">
      <a href="#top" aria-label="ResuMate home"><Brand /></a>
      <small>© {new Date().getFullYear()} ResuMate</small>
      <ul className="lp-social" aria-label="ResuMate links">
        {socials.map(({ name, label, href, icon }) => (
          <li key={name}>
            <a href={href} target="_blank" rel="noopener noreferrer" title={name}
              aria-label={`${label} (opens in a new tab)`}>{icon}</a>
          </li>
        ))}
      </ul>
    </footer>
  );
}
