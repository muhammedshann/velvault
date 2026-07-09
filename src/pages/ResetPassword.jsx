import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { authApi } from "../lib/api.js";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { Field, Notice, SubmitButton } from "../components/auth/Field.jsx";

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    email: params.get("email") || "",
    code: "",
    new_password: "",
  });
  const [error, setError] = useState("");
  const [success] = useState(location.state?.notice || "");
  const [pending, setPending] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await authApi.confirmReset({
        email: form.email.trim(),
        code: form.code.trim(),
        new_password: form.new_password,
      });
      navigate("/login", {
        state: { notice: "Password updated. Log in with your new password." },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Almost there"
      title="New password."
      subtitle="Enter the code we emailed you and choose a new password."
      footer={
        <>
          Need a new code?{" "}
          <Link to="/forgot-password" className="text-cobalt hover:underline">
            Request again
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
          label="Reset code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          maxLength={6}
          value={form.code}
          onChange={update("code")}
          placeholder="123456"
        />
        <Field
          id="new_password"
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.new_password}
          onChange={update("new_password")}
          placeholder="At least 8 characters"
        />
        <SubmitButton pending={pending}>Update password →</SubmitButton>
      </form>
    </AuthLayout>
  );
}
