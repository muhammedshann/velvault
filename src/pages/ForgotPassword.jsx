import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../lib/api.js";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import { Field, Notice, SubmitButton } from "../components/auth/Field.jsx";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await authApi.requestReset(email);
      navigate(`/reset-password?email=${encodeURIComponent(email)}`, {
        state: { notice: "If that account exists, we sent a reset code to the email." },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Forgot password"
      title="Reset it."
      subtitle="Enter your email and we'll send a code to set a new password."
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="text-cobalt hover:underline">
            Back to log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Notice error={error} />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@studio.com"
        />
        <SubmitButton pending={pending}>Send reset code →</SubmitButton>
      </form>
    </AuthLayout>
  );
}
