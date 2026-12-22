// Desktop-only fan of real template previews for the sign-up page. Loaded lazily by Signup.
import TemplatePreview from "../Portrait/TemplatePreview";
import { defaultSettings, sampleResume } from "../../utils/portrait";

// Same accents as the landing gallery.
const SHEETS = [
  { slot: "left", id: "classic" },
  { slot: "right", id: "azure", accentColor: "#41678A" },
  { slot: "center", id: "executive", accentColor: "#115951" },
];

const settingsFor = ({ id, accentColor }) => ({
  ...defaultSettings(id),
  ...(accentColor ? { accentColor } : {}),
});

const SAMPLES = SHEETS.map((sheet) => ({ ...sheet, settings: settingsFor(sheet) }));

export default function SignupShowcase() {
  return (
    <div className="au-fan">
      {SAMPLES.map(({ slot, id, settings }) => (
        <div key={id} className="au-fan__sheet" data-slot={slot}>
          <TemplatePreview templateId={id} resume={sampleResume} settings={settings} eager className="au-sample" />
        </div>
      ))}
    </div>
  );
}
