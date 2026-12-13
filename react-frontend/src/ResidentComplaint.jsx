import { useState } from "react";
import { API_BASE } from "./api";

export default function ResidentComplaint({ accessToken }) {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch(
        `${API_BASE}/api/complaints/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const details = errorData.detail || Object.values(errorData)
          .flat()
          .join(", ");
        throw new Error(details || "Please try again.");
      }

      const title = formData.get("title");
      form.reset();
      setSubmittedTitle(title);
    } catch (error) {
      setMessage(`Could not submit complaint: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <p className="eyebrow">YOUR VOICE MATTERS</p>
      <h1>Report a neighborhood issue</h1>
      <p className="intro">Share the details so your community administrator can review it.</p>

      {submittedTitle ? (
        <section className="thank-you" role="status">
          <div className="success-icon" aria-hidden="true">OK</div>
          <h2>Thank you for your complaint!</h2>
          <p>
            Your report <strong>"{submittedTitle}"</strong> has been received.
            The community team will review it and update its status.
          </p>
          <button className="button-secondary" type="button" onClick={() => setSubmittedTitle("")}>
            Submit another complaint
          </button>
        </section>
      ) : (
      <form onSubmit={handleSubmit}>
        <label>
          Issue title
          <input name="title" required maxLength="140" />
        </label>

        <label>
          Description
          <textarea name="description" required rows="4" />
        </label>

        <label>
          Category
          <select name="category" required defaultValue="">
            <option value="" disabled>Choose a category</option>
            <option value="roads">Roads</option>
            <option value="waste">Waste</option>
            <option value="lighting">Street lighting</option>
            <option value="water">Water supply</option>
            <option value="other">Other</option>
          </select>
        </label>

        <label>
          Address
          <input name="address" required maxLength="255" />
        </label>

        <label>
          Photo (optional)
          <input name="photo" type="file" accept="image/*" />
        </label>

        <button className="button-primary" type="submit" disabled={isSubmitting || !accessToken}>
          {isSubmitting ? "Submitting..." : "Submit complaint"}
        </button>

        {!accessToken && <p>Sign in to submit a complaint.</p>}
        {message && <p className="error-message" role="alert">{message}</p>}
      </form>
      )}
    </main>
  );
}