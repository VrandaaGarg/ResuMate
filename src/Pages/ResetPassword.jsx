import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { HiCheckCircle, HiLink } from "react-icons/hi2";
import { auth } from "../firebase";
import PenDocument from "../Components/Loaders/PenDocument";
import { AuthLayout, AuthStatus } from "../Components/Auth/AuthLayout";
import { FormAlert, PasswordField, PasswordTips, SubmitButton } from "../Components/Auth/AuthFields";
import {
  authErrorCode,
  friendlyAuthError,
  validateNewPassword,
  WEAK_PASSWORD_CODES,
} from "../Components/Auth/authUtils";

const LINK_ERRORS = new Set(["auth/expired-action-code", "auth/invalid-action-code"]);

// Keyed by the code, so a new link opened in this tab starts from a clean form and re-verifies.
export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get("oobCode") || "";
  return <ResetPasswordFlow key={oobCode} oobCode={oobCode} />;
}

function ResetPasswordFlow({ oobCode }) {
  // missing | checking | invalid | ready | done
  const [stage, setStage] = useState(oobCode ? "checking" : "missing");
  const [linkError, setLinkError] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!oobCode) return;
    let cancelled = false;
    verifyPasswordResetCode(auth, oobCode)
      .then((email) => {
        if (cancelled) return;
        setAccountEmail(email);
        setStage("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        // Only a rejected code ends the flow; on network trouble the form still gets a chance.
        if (LINK_ERRORS.has(authErrorCode(err))) {
          setLinkError(friendlyAuthError(err));
          setStage("invalid");
        } else {
          setStage("ready");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (loading) return;

    const nextErrors = validateNewPassword(form.password, form.confirm);
    setErrors(nextErrors);
    setFormError("");
    if (nextErrors.password) return passwordRef.current?.focus();
    if (nextErrors.confirm) return confirmRef.current?.focus();

    setLoading(true);
    try {
      await confirmPasswordReset(auth, oobCode, form.password);
      setStage("done");
    } catch (err) {
      const code = authErrorCode(err);
      if (LINK_ERRORS.has(code)) {
        setLinkError(friendlyAuthError(err));
        setStage("invalid");
      } else if (WEAK_PASSWORD_CODES.has(code)) {
        setErrors({ password: friendlyAuthError(err) });
        passwordRef.current?.focus();
      } else {
        setFormError(friendlyAuthError(err, "We couldn’t update your password. Please try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  if (stage === "missing" || stage === "invalid") {
    return (
      <AuthLayout>
        <AuthStatus
          tone="error"
          icon={HiLink}
          title={stage === "missing" ? "This link is incomplete" : "This link no longer works"}
          actions={
            <>
              <Link to="/forgot-password" className="au-btn au-btn--primary au-btn--block">
                Request a new link
              </Link>
              <Link to="/login" className="au-btn au-btn--block">
                Back to sign in
              </Link>
            </>
          }
        >
          <p>
            {stage === "missing"
              ? "The reset code is missing. Open the link straight from your email, or request a new one."
              : `${linkError} Reset links work once and expire after a while.`}
          </p>
        </AuthStatus>
      </AuthLayout>
    );
  }

  if (stage === "done") {
    return (
      <AuthLayout>
        <AuthStatus
          icon={HiCheckCircle}
          title="Password updated"
          actions={
            <Link
              to="/login"
              state={accountEmail ? { email: accountEmail } : undefined}
              className="au-btn au-btn--primary au-btn--block"
            >
              Sign in
            </Link>
          }
        >
          <p>Your new password is set. Sign in to get back to your résumé.</p>
        </AuthStatus>
      </AuthLayout>
    );
  }

  if (stage === "checking") {
    return (
      <AuthLayout>
        <div className="au-checking" role="status" aria-live="polite">
          <PenDocument />
          <span>Checking your reset link…</span>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle={
        accountEmail ? (
          <>
            For <strong className="au-email">{accountEmail}</strong>
          </>
        ) : (
          "Pick something you haven’t used here before."
        )
      }
    >
      <form className="au-form" onSubmit={handleReset} noValidate aria-busy={loading || undefined}>
        <FormAlert>{formError}</FormAlert>
        {accountEmail && (
          // Lets password managers save the new password against the right account.
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={accountEmail}
            readOnly
            tabIndex={-1}
            aria-hidden="true"
            className="au-sr"
          />
        )}
        <PasswordField
          ref={passwordRef}
          id="reset-password"
          name="password"
          label="New password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
          describedById="reset-password-rules"
          required
        />
        <PasswordTips id="reset-password-rules" value={form.password} />
        <PasswordField
          ref={confirmRef}
          id="reset-confirm"
          name="confirm"
          label="Confirm new password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={handleChange}
          error={errors.confirm}
          required
        />
        <SubmitButton loading={loading} loadingLabel="Updating…">Update password</SubmitButton>
      </form>
    </AuthLayout>
  );
}
