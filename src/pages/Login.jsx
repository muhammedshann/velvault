import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { Field, Notice, SubmitButton } from "../components/auth/Field.jsx";
import GoogleSignInButton from "../components/auth/GoogleSignInButton.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.notice || "");
  const [pending, setPending] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.redirectTo || "/products");
    } catch (err) {
      if (err.data?.code === "verification_required") {
        navigate(`/verify?email=${encodeURIComponent(err.data.email)}`, {
          state: {
            notice: err.message,
            redirectTo: location.state?.redirectTo,
            loginChallenge: err.data.login_challenge,
          },
        });
        return;
      }
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Log in."
      subtitle="Access your library and re-download everything you've bought."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" className="text-cobalt hover:underline">
            Create an account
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
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={update("password")}
          placeholder="••••••••"
        />
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-cobalt"
          >
            Forgot password?
          </Link>
        </div>
        <SubmitButton pending={pending}>Log in →</SubmitButton>
      </form>

      <GoogleSignInButton redirectTo={location.state?.redirectTo} />
    </AuthLayout>
  );
}
