import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { Field, Notice, SubmitButton } from "../components/auth/Field.jsx";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: params.get("email") || "", code: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(state?.notice || "");
  const [pending, setPending] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await verifyEmail({
        email: form.email.trim(),
        code: form.code.trim(),
        login_challenge: state?.loginChallenge,
      });
      if (result.access && result.refresh) {
        navigate(state?.redirectTo || "/account", { replace: true });
        return;
      }
      navigate("/login", {
        state: { notice: "Email verified. You can now log in.", redirectTo: state?.redirectTo },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  const resend = async () => {
    setError("");
    setSuccess("");
    try {
      await authApi.resendVerification(form.email);
      setSuccess("If that account exists and is unverified, a new code was sent.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout
      eyebrow="One quick step"
      title="Verify email."
      subtitle="Enter the 6-digit code we sent to your email address."
      footer={
        <>
          Wrong email?{" "}
          <Link to="/signup" className="text-cobalt hover:underline">
            Sign up again
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Notice error={error} success={success} />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={update("email")}
          placeholder="you@studio.com"
        />
        <Field
          id="code"
          label="Verification code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={6}
          value={form.code}
          onChange={update("code")}
          placeholder="123456"
        />
        <SubmitButton pending={pending}>Verify →</SubmitButton>
        <button
          type="button"
          onClick={resend}
          className="w-full text-center font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-cobalt"
        >
          Didn't get it? Resend code
        </button>
      </form>
    </AuthLayout>
  );
}
