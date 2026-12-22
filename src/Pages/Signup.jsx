import { lazy, Suspense, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import showSuccessToast from "../Components/showSuccessToast";
import { Accent, AuthLayout } from "../Components/Auth/AuthLayout";
import useMediaQuery from "../Components/Auth/useMediaQuery";
import {
  AuthSwitch,
  FormAlert,
  PasswordField,
  PasswordTips,
  SubmitButton,
  TextField,
} from "../Components/Auth/AuthFields";
import {
  authErrorCode,
  carryState,
  friendlyAuthError,
  goToNext,
  isEmail,
  readNext,
  validateNewPassword,
} from "../Components/Auth/authUtils";

// A failed decorative preview download must leave the signup form usable.
const SignupShowcase = lazy(() =>
  import("../Components/Auth/SignupShowcase").catch(() => ({ default: () => null }))
);
const WIDE = "(min-width: 1024px)";

function Showcase() {
  const wide = useMediaQuery(WIDE);
  return (
    <div className="au-showcase" aria-hidden="true">
      {wide && (
        <Suspense fallback={null}>
          <SignupShowcase />
        </Suspense>
      )}
    </div>
  );
}

const FIELD_FOR_CODE = {
  "auth/email-already-in-use": "email",
  "auth/invalid-email": "email",
  "auth/weak-password": "password",
  "auth/password-does-not-meet-requirements": "password",
};

const validate = (form) => {
  const { password, confirm } = validateNewPassword(form.password, form.confirmPassword);
  return {
    name: form.name.trim() ? "" : "Enter your name.",
    email: !form.email.trim() ? "Enter your email address." : !isEmail(form.email) ? "Enter a valid email address." : "",
    password,
    confirmPassword: confirm,
  };
};

const Signup = () => {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const next = readNext(location.state);

  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const refs = {
    name: useRef(null),
    email: useRef(null),
    password: useRef(null),
    confirmPassword: useRef(null),
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const nextErrors = validate(form);
    setErrors(nextErrors);
    setFormError("");
    const firstInvalid = Object.keys(refs).find((key) => nextErrors[key]);
    if (firstInvalid) return refs[firstInvalid].current?.focus();

    setLoading(true);
    const result = await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password });
    if (result?.success) {
      showSuccessToast("Account created. Welcome to ResuMate!");
      goToNext(navigate, next);
      return;
    }
    setLoading(false);
    const field = FIELD_FOR_CODE[authErrorCode(result?.error)];
    const message = friendlyAuthError(result?.error, "We couldn’t create your account. Please try again.");
    if (field) {
      setErrors({ [field]: message });
      refs[field].current?.focus();
    } else {
      setFormError(message);
    }
  };

  return (
    <AuthLayout
      title={<>Your résumé and <Accent>portfolio.</Accent></>}
      subtitle="Create an account to build both from one set of details."
      aside={<Showcase />}
      footer={
        <AuthSwitch prompt="Already have an account?" to="/login" state={carryState(next)}>
          Sign in
        </AuthSwitch>
      }
    >
      <form className="au-form" onSubmit={handleSubmit} noValidate aria-busy={loading || undefined}>
        <FormAlert>{formError}</FormAlert>
        <TextField
          ref={refs.name}
          id="signup-name"
          name="name"
          label="Full name"
          autoComplete="name"
          autoCapitalize="words"
          value={form.name}
          onChange={handleChange}
          error={errors.name}
          required
        />
        <TextField
          ref={refs.email}
          id="signup-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
          required
        />
        <div className="au-form__pair">
          <PasswordField
            ref={refs.password}
            id="signup-password"
            name="password"
            label="Password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            describedById="signup-password-rules"
            required
          />
          <PasswordTips id="signup-password-rules" value={form.password} />
          <PasswordField
            ref={refs.confirmPassword}
            id="signup-confirm"
            name="confirmPassword"
            label="Confirm password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
            required
          />
        </div>
        <SubmitButton loading={loading} loadingLabel="Creating account…">Create account</SubmitButton>
      </form>
    </AuthLayout>
  );
};

export default Signup;
