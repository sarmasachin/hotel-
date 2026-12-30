"use client";

import { useState } from "react";

export function AuthPasswordField({
  label,
  value,
  onChange,
  onBlur,
  name,
  autoComplete,
  minLength,
  icon = false,
  error,
  errorId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name: string;
  autoComplete: string;
  minLength?: number;
  icon?: boolean;
  error?: string;
  errorId?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="auth-field auth-float">
      <span className={icon ? "auth-password luxe-password" : "auth-password"}>
        {icon ? (
          <svg className="luxe-field-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        ) : null}
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          type={show ? "text" : "password"}
          name={name}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          maxLength={200}
          placeholder=" "
          aria-invalid={Boolean(error)}
          aria-describedby={error && errorId ? errorId : undefined}
        />
        <span className="auth-float-label">{label}</span>
        <button type="button" onClick={() => setShow((current) => !current)}>
          {show ? "Hide" : "Show"}
        </button>
      </span>
      {error ? (
        <em id={errorId} className="auth-field-error" role="alert">
          {error}
        </em>
      ) : null}
    </label>
  );
}
