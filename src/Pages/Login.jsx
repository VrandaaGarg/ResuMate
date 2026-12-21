import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import showSuccessToast from "../Components/showSuccessToast";
import { Accent, AuthLayout } from "../Components/Auth/AuthLayout";
import { AuthSwitch, FormAlert, PasswordField, SubmitButton, TextField } from "../Components/Auth/AuthFields";
import { authErrorCode, carryState, friendlyAuthError, goToNext, isEmail, readNext } from "../Components/Auth/authUtils";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const next = readNext(location.state);

  const [form, setForm] = useState({
    email: typeof location.state?.email === "string" ? location.state.email : "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const nextErrors = {
      email: !form.email.trim() ? "Enter your email address." : !isEmail(form.email) ? "Enter a valid email address." : "",
      password: form.password ? "" : "Enter your password.",
    };
    setErrors(nextErrors);
    setFormError("");
    if (nextErrors.email) return emailRef.current?.focus();
    if (nextErrors.password) return passwordRef.current?.focus();

    setLoading(true);
    const result = await login({ email: form.email.trim(), password: form.password });
    if (result?.success) {
      showSuccessToast("Welcome back!");
      goToNext(navigate, next);
      return;
    }
    setLoading(false);
    if (authErrorCode(result?.error) === "auth/invalid-email") {
      setErrors({ email: friendlyAuthError(result.error) });
      emailRef.current?.focus();
    } else {
      setFormError(friendlyAuthError(result?.error, "Sign-in failed. Please try again."));
    }
  };

  return (
    <AuthLayout
      title={<>Welcome <Accent>back.</Accent></>}
      subtitle="Sign in to pick up your résumé where you left off."
      footer={
        <AuthSwitch prompt="New to ResuMate?" to="/signup" state={carryState(next)}>
          Create an account
        </AuthSwitch>
      }
    >
      <form className="au-form" onSubmit={handleSubmit} noValidate aria-busy={loading || undefined}>
        <FormAlert>{formError}</FormAlert>
        <TextField
          ref={emailRef}
          id="login-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
          required
        />
        <PasswordField
          ref={passwordRef}
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
          required
          aside={
            <Link
              to="/forgot-password"
              state={carryState(next, form.email.trim() ? { email: form.email.trim() } : undefined)}
              className="au-link au-link--small"
            >
              Forgot password?
            </Link>
          }
        />
        <SubmitButton loading={loading} loadingLabel="Signing in…">Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
