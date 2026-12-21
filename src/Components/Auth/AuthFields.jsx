// Form primitives shared by the auth pages. Styling lives in auth.css (.au-*).
import { forwardRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiArrowRight,
  HiCheck,
  HiExclamationCircle,
  HiExclamationTriangle,
  HiEye,
  HiEyeSlash,
} from "react-icons/hi2";
import { PASSWORD_TIPS } from "./authUtils";

const describedBy = (...ids) => ids.filter(Boolean).join(" ") || undefined;

const FieldError = ({ id, children }) =>
  children ? (
    <p id={id} className="au-field__error">
      <HiExclamationCircle aria-hidden="true" />
      <span>{children}</span>
    </p>
  ) : null;

export const TextField = forwardRef(function TextField(
  { id, label, error, hint, aside, ...inputProps },
  ref
) {
  const errorId = `${id}-error`;
  const hintId = hint ? `${id}-hint` : null;
  return (
    <div className="au-field">
      <div className="au-field__head">
        <label htmlFor={id} className="au-field__label">{label}</label>
        {aside}
      </div>
      <input
        ref={ref}
        id={id}
        className="au-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(error && errorId, hintId)}
        {...inputProps}
      />
      {hint && <p id={hintId} className="au-field__hint">{hint}</p>}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

export const PasswordField = forwardRef(function PasswordField(
  { id, label, error, aside, describedById, ...inputProps },
  ref
) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const errorId = `${id}-error`;
  const capsId = `${id}-caps`;

  const trackCaps = (event) => setCapsLock(Boolean(event.getModifierState?.("CapsLock")));

  return (
    <div className="au-field">
      <div className="au-field__head">
        <label htmlFor={id} className="au-field__label">{label}</label>
        {aside}
      </div>
      <div className="au-password">
        <input
          ref={ref}
          id={id}
          type={visible ? "text" : "password"}
          className="au-input"
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(error && errorId, capsLock && capsId, describedById)}
          onKeyDown={trackCaps}
          onKeyUp={trackCaps}
          onBlur={() => setCapsLock(false)}
          {...inputProps}
        />
        <button
          type="button"
          className="au-password__toggle"
          aria-label="Show password"
          aria-pressed={visible}
          aria-controls={id}
          title={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <HiEyeSlash aria-hidden="true" /> : <HiEye aria-hidden="true" />}
        </button>
      </div>
      {capsLock && (
        <p id={capsId} className="au-field__hint au-field__hint--warn">
          <HiExclamationTriangle aria-hidden="true" />
          Caps Lock is on
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

// Optional guidance; nothing here blocks submission.
export const PasswordTips = ({ id, value }) => {
  const met = PASSWORD_TIPS.filter((tip) => tip.test(value)).length;
  return (
    <div id={id} className="au-rules">
      <div className="au-rules__meter" aria-hidden="true">
        {PASSWORD_TIPS.map((tip, i) => (
          <span key={tip.id} className={i < met ? "is-on" : undefined} />
        ))}
      </div>
      <p className="au-rules__intro">Suggested: a long password you don’t use anywhere else.</p>
      <ul className="au-rules__list" aria-label="Password suggestions">
        {PASSWORD_TIPS.map((tip) => {
          const ok = tip.test(value);
          return (
            <li key={tip.id} className={ok ? "is-met" : undefined}>
              <span className="au-rules__mark" aria-hidden="true">{ok && <HiCheck />}</span>
              {tip.label}
              {ok && <span className="au-sr"> (yes)</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const FormAlert = ({ children }) =>
  children ? (
    <div className="au-alert" role="alert">
      <HiExclamationCircle aria-hidden="true" />
      <p>{children}</p>
    </div>
  ) : null;

export const SubmitButton = ({ loading, loadingLabel, children }) => (
  <button
    type="submit"
    className="au-btn au-btn--primary au-btn--block"
    aria-disabled={loading || undefined}
    aria-busy={loading || undefined}
  >
    {loading ? (
      <>
        <span className="au-spinner" aria-hidden="true" />
        <span>{loadingLabel}</span>
      </>
    ) : (
      <>
        <span>{children}</span>
        <HiArrowRight className="au-btn__arrow" aria-hidden="true" />
      </>
    )}
  </button>
);

export const AuthSwitch = ({ prompt, to, state, children }) => (
  <p className="au-switch">
    {prompt}{" "}
    <Link to={to} state={state} className="au-link">{children}</Link>
  </p>
);
