"use client";

import { useId, useState } from "react";

const VENUES = [
  { id: "restaurant", label: "Restaurant" },
  { id: "hotel", label: "Hotel" },
  { id: "both", label: "Both" },
] as const;

type FieldName = "name" | "email" | "phone" | "venue" | "placeName" | "message";
type FieldErrors = Partial<Record<FieldName, string>>;

function emailOk(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function phoneOk(phone: string) {
  if (!phone) return true;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+0-9()\-\s]{8,20}$/.test(phone);
}

export function LandingContactForm() {
  const formId = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [venue, setVenue] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [message, setMessage] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  function fieldId(field: FieldName) {
    return `${formId}-${field}`;
  }

  function errorId(field: FieldName) {
    return `${formId}-${field}-error`;
  }

  function validateField(field: FieldName, next = { name, email, phone, venue, placeName, message }) {
    if (field === "name" && next.name.trim().length < 2) return "Enter your name.";
    if (field === "email" && !emailOk(next.email.trim().toLowerCase())) {
      return "Enter a valid email, like name@place.com.";
    }
    if (field === "phone" && !phoneOk(next.phone.trim())) {
      return "Enter a phone number with 8 to 15 digits, or leave it blank.";
    }
    if (field === "venue" && !VENUES.some((item) => item.id === next.venue)) {
      return "Choose restaurant, hotel, or both.";
    }
    if (field === "placeName" && next.placeName.trim() && next.placeName.trim().length < 2) {
      return "Enter the place name, or leave it blank.";
    }
    if (field === "message" && next.message.trim().length < 10) {
      return "Write at least 10 characters so we know how to help.";
    }
    return "";
  }

  function setFieldError(field: FieldName, value: string) {
    setErrors((current) => {
      const copy = { ...current };
      if (value) copy[field] = value;
      else delete copy[field];
      return copy;
    });
  }

  function onBlur(field: FieldName) {
    setFieldError(field, validateField(field));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const nextErrors: FieldErrors = {};
    (["name", "email", "phone", "venue", "placeName", "message"] as FieldName[]).forEach((field) => {
      const messageText = validateField(field);
      if (messageText) nextErrors[field] = messageText;
    });
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          venue,
          placeName,
          message,
          companyWebsite,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fields?: FieldErrors;
      };
      if (!response.ok || !data.ok) {
        if (data.fields) setErrors(data.fields);
        setFormError(data.error || "The message could not be sent. Try again.");
        return;
      }
      setSent(true);
    } catch {
      setFormError("The message could not be sent. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="lp-contact-card lp-contact-success" role="status">
        <p className="lp-kicker">Received</p>
        <h3>Your message is with us.</h3>
        <p>We will reply to {email.trim().toLowerCase()}. You can open the live demo while you wait.</p>
        <button
          type="button"
          className="lp-btn lp-btn-ghost"
          onClick={() => {
            setSent(false);
            setName("");
            setEmail("");
            setPhone("");
            setVenue("");
            setPlaceName("");
            setMessage("");
            setErrors({});
            setFormError("");
          }}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className="lp-contact-card" onSubmit={onSubmit} noValidate>
      <div className="lp-contact-pair">
        <label className="lp-contact-field" htmlFor={fieldId("name")}>
          <span>Name</span>
          <input
            id={fieldId("name")}
            name="name"
            autoComplete="name"
            value={name}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? errorId("name") : undefined}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) setFieldError("name", "");
            }}
            onBlur={() => onBlur("name")}
          />
          {errors.name ? (
            <em id={errorId("name")} role="alert">
              {errors.name}
            </em>
          ) : null}
        </label>
        <label className="lp-contact-field" htmlFor={fieldId("email")}>
          <span>Email</span>
          <input
            id={fieldId("email")}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? errorId("email") : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (errors.email) setFieldError("email", "");
            }}
            onBlur={() => onBlur("email")}
          />
          {errors.email ? (
            <em id={errorId("email")} role="alert">
              {errors.email}
            </em>
          ) : null}
        </label>
      </div>

      <label className="lp-contact-field" htmlFor={fieldId("phone")}>
        <span>
          Phone <small>Optional</small>
        </span>
        <input
          id={fieldId("phone")}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          value={phone}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? errorId("phone") : undefined}
          onChange={(event) => {
            setPhone(event.target.value);
            if (errors.phone) setFieldError("phone", "");
          }}
          onBlur={() => onBlur("phone")}
        />
        {errors.phone ? (
          <em id={errorId("phone")} role="alert">
            {errors.phone}
          </em>
        ) : null}
      </label>

      <fieldset className="lp-contact-field lp-contact-venue">
        <legend>This is for</legend>
        <div className="lp-contact-choices">
          {VENUES.map((item) => (
            <label key={item.id} className={venue === item.id ? "is-on" : undefined}>
              <input
                type="radio"
                name="venue"
                value={item.id}
                checked={venue === item.id}
                onChange={() => {
                  setVenue(item.id);
                  setFieldError("venue", "");
                }}
              />
              {item.label}
            </label>
          ))}
        </div>
        {errors.venue ? (
          <em id={errorId("venue")} role="alert">
            {errors.venue}
          </em>
        ) : null}
      </fieldset>

      <label className="lp-contact-field" htmlFor={fieldId("placeName")}>
        <span>
          Place name <small>Optional</small>
        </span>
        <input
          id={fieldId("placeName")}
          name="placeName"
          autoComplete="organization"
          value={placeName}
          aria-invalid={Boolean(errors.placeName)}
          aria-describedby={errors.placeName ? errorId("placeName") : undefined}
          onChange={(event) => {
            setPlaceName(event.target.value);
            if (errors.placeName) setFieldError("placeName", "");
          }}
          onBlur={() => onBlur("placeName")}
        />
        {errors.placeName ? (
          <em id={errorId("placeName")} role="alert">
            {errors.placeName}
          </em>
        ) : null}
      </label>

      <label className="lp-contact-field" htmlFor={fieldId("message")}>
        <span>Message</span>
        <textarea
          id={fieldId("message")}
          name="message"
          rows={5}
          value={message}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? errorId("message") : undefined}
          onChange={(event) => {
            setMessage(event.target.value);
            if (errors.message) setFieldError("message", "");
          }}
          onBlur={() => onBlur("message")}
        />
        {errors.message ? (
          <em id={errorId("message")} role="alert">
            {errors.message}
          </em>
        ) : null}
      </label>

      <label className="lp-contact-trap" htmlFor={`${formId}-company`} aria-hidden="true">
        Company website
        <input
          id={`${formId}-company`}
          name="companyWebsite"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={companyWebsite}
          onChange={(event) => setCompanyWebsite(event.target.value)}
        />
      </label>

      {formError ? (
        <p className="lp-contact-form-error" role="alert">
          {formError}
        </p>
      ) : null}

      <button type="submit" className="lp-btn lp-contact-submit" disabled={busy}>
        {busy ? "Sending…" : "Send message"}
      </button>
      <p className="lp-contact-note">We use these details only to reply. No newsletter signup.</p>
    </form>
  );
}
