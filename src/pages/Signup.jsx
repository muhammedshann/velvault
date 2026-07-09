import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../lib/api.js";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { Field, Notice, SubmitButton } from "../components/auth/Field.jsx";
import GoogleSignInButton from "../components/auth/GoogleSignInButton.jsx";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("The two passwords don't match. Please re-enter them.");
      return;
    }
    setPending(true);
    try {
      const { confirm, ...payload } = form;
      await authApi.register(payload);
      navigate(`/verify?email=${encodeURIComponent(form.email)}`, {
        state: { notice: "Account created. Enter the code we sent to verify your email." },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Join VELVAULT"
      title="Create account."
      subtitle="Pay once, download instantly, keep forever. Your purchases live in your library."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-cobalt hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Notice error={error} />
        <Field
          id="full_name"
          label="Full name"
          type="text"
          autoComplete="name"
          value={form.full_name}
          onChange={update("full_name")}
          placeholder="Alex Doe"
        />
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
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.password}
          onChange={update("password")}
          placeholder="At least 8 characters"
        />
        <Field
          id="confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.confirm}
          onChange={update("confirm")}
          placeholder="Re-enter your password"
        />
        <SubmitButton pending={pending}>Create account →</SubmitButton>
        <p className="text-center font-mono text-[9px] uppercase tracking-widest text-ink/35">
          We'll email you a 6-digit code to confirm your address.
        </p>
      </form>

      <GoogleSignInButton />
    </AuthLayout>
  );
}
