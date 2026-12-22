import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { HiEnvelopeOpen } from "react-icons/hi2";
import { auth } from "../firebase";
import showSuccessToast from "../Components/showSuccessToast";
import { AuthLayout, AuthStatus } from "../Components/Auth/AuthLayout";
import { AuthSwitch, FormAlert, SubmitButton, TextField } from "../Components/Auth/AuthFields";
import { authErrorCode, carryState, friendlyAuthError, isEmail, readNext } from "../Components/Auth/authUtils";

export default function ForgotPassword() {
  const location = useLocation();
  const next = readNext(location.state);
  const [email, setEmail] = useState(typeof location.state?.email === "string" ? location.state.email : "");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const emailRef = useRef(null);

  const backToLogin = carryState(next, sentTo || email.trim() ? { email: sentTo || email.trim() } : undefined);

  const send = async (address) => {
    setLoading(true);
    setFormError("");
    try {
      await sendPasswordResetEmail(auth, address);
      return true;
    } catch (err) {
      const code = authErrorCode(err);
      // Firebase may report unknown accounts; treat them as sent so addresses can't be probed.
      if (code === "auth/user-not-found") return true;
      if (code === "auth/invalid-email" || code === "auth/missing-email") {
        setError(friendlyAuthError(err));
        emailRef.current?.focus();
      } else {
        setFormError(friendlyAuthError(err, "We couldn’t send the email. Please try again."));
      }
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const address = email.trim();
    const message = !address ? "Enter your email address." : !isEmail(address) ? "Enter a valid email address." : "";
    setError(message);
    if (message) return emailRef.current?.focus();
    if (await send(address)) setSentTo(address);
  };

  const resend = async () => {
    if (loading) return;
    if (await send(sentTo)) showSuccessToast("Sent again. Check your inbox.");
  };

  if (sentTo) {
    return (
      <AuthLayout>
        <AuthStatus
          icon={HiEnvelopeOpen}
          title="Check your inbox"
          actions={
            <>
              <Link to="/login" state={backToLogin} className="au-btn au-btn--primary au-btn--block">
                Back to sign in
              </Link>
              <button
                type="button"
                className="au-btn au-btn--block"
                onClick={resend}
                aria-disabled={loading || undefined}
                aria-busy={loading || undefined}
              >
                {loading ? "Sending…" : "Send the link again"}
              </button>
            </>
          }
        >
          <p>
            If an account exists for <strong>{sentTo}</strong>, a password reset link is on its way.
          </p>
          <p>It can take a minute. Check your spam folder if it doesn’t arrive.</p>
          <FormAlert>{formError}</FormAlert>
        </AuthStatus>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email you signed up with and we’ll send you a reset link."
      footer={
        <AuthSwitch prompt="Remembered it?" to="/login" state={backToLogin}>
          Back to sign in
        </AuthSwitch>
      }
    >
      <form className="au-form" onSubmit={handleSubmit} noValidate aria-busy={loading || undefined}>
        <FormAlert>{formError}</FormAlert>
        <TextField
          ref={emailRef}
          id="forgot-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
          error={error}
          required
        />
        <SubmitButton loading={loading} loadingLabel="Sending…">Send reset link</SubmitButton>
      </form>
    </AuthLayout>
  );
}
