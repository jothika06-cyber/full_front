import { useEffect, useState } from "react";
import { API_BASE } from "./api";

export default function ResidentComplaint({ accessToken }) {
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyMessage, setHistoryMessage] = useState("Loading your reports...");
  const [refreshKey, setRefreshKey] = useState(0);
  const [coordinates, setCoordinates] = useState({ latitude: "", longitude: "" });
  const [locationMessage, setLocationMessage] = useState("");
  const [locating, setLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/complaints/?page=${historyPage}&page_size=10&ordering=-created_at`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.detail || "Could not load your report history.");
        }
        return data;
      })
      .then((data) => {
        setHistory(data.results);
        setHistoryCount(data.count);
        setHistoryMessage(data.count ? "" : "You have not submitted any reports yet.");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setHistoryMessage(error.message);
      });

    return () => controller.abort();
  }, [accessToken, historyPage, refreshKey]);

  function captureLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Location is not supported by this browser.");
      return;
    }

    setLocationMessage("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoordinates({
          latitude: coords.latitude.toFixed(6),
          longitude: coords.longitude.toFixed(6),
        });
        setLocationMessage("Location added to your report.");
        setLocating(false);
      },
      () => {
        setLocationMessage("Could not access location. Check browser permission and try again.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      if (Boolean(coordinates.latitude) !== Boolean(coordinates.longitude)) {
        throw new Error("Provide both coordinates or leave both blank.");
      }
      if (coordinates.latitude && coordinates.longitude) {
        formData.set("latitude", coordinates.latitude);
        formData.set("longitude", coordinates.longitude);
      } else {
        formData.delete("latitude");
        formData.delete("longitude");
      }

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
      setCoordinates({ latitude: "", longitude: "" });
      setLocationMessage("");
      setHistoryPage(1);
      setSubmittedTitle(title);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setMessage(`Could not submit complaint: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="dashboard-main">
      <header className="page-heading">
        <div>
          <p className="eyebrow">RESIDENT SERVICES</p>
          <h1>Report a neighborhood issue</h1>
          <p className="intro">Share the details so your community administrator can review it.</p>
        </div>
        <div className="heading-stamp" aria-hidden="true">CP</div>
      </header>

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

        <section className="location-panel">
          <div>
            <strong>Add a map location</strong>
            <p>Share your device location to help the team find the issue.</p>
          </div>
          <button
            className="button-secondary"
            type="button"
            onClick={captureLocation}
            disabled={locating}
          >
            {locating ? "Finding location…" : "Use my location"}
          </button>
          <div className="coordinate-fields">
            <label>
              Latitude
              <input
                name="latitude"
                type="number"
                min="-90"
                max="90"
                step="any"
                value={coordinates.latitude}
                onChange={(event) => setCoordinates((current) => ({
                  ...current,
                  latitude: event.target.value,
                }))}
              />
            </label>
            <label>
              Longitude
              <input
                name="longitude"
                type="number"
                min="-180"
                max="180"
                step="any"
                value={coordinates.longitude}
                onChange={(event) => setCoordinates((current) => ({
                  ...current,
                  longitude: event.target.value,
                }))}
              />
            </label>
          </div>
          {locationMessage && <p className="location-message" role="status">{locationMessage}</p>}
        </section>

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

      <section className="history-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR REPORTS</p>
            <h2>Track your issues</h2>
          </div>
          <span className="history-count">{history.length} shown</span>
        </div>
        {historyMessage && (
          <p className={historyMessage.startsWith("Could not") ? "error-message" : "notice-message"} role="status">
            {historyMessage}
          </p>
        )}
        {history.length > 0 && (
          <>
            <div className="history-list">
              {history.map((complaint) => (
                <article className="history-card" key={complaint.id}>
                  <div className="history-card-top">
                    <div>
                      <h3>{complaint.title}</h3>
                      <p>{complaint.address} · {new Date(complaint.created_at).toLocaleDateString()}</p>
                    </div>
                    <span className={`status-badge status-${complaint.status}`}>
                      {complaint.status === "review" ? "Under review" : complaint.status === "progress" ? "In progress" : complaint.status}
                    </span>
                  </div>
                  <p className="history-description">{complaint.description}</p>
                  {complaint.latitude != null && complaint.longitude != null && (
                    <a
                      className="map-link"
                      href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=16/${complaint.latitude}/${complaint.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View report location
                    </a>
                  )}
                </article>
              ))}
            </div>
            <div className="pagination">
              <span>{historyCount} report{historyCount === 1 ? "" : "s"}</span>
              <div>
                <button
                  className="button-secondary"
                  type="button"
                  disabled={historyPage === 1}
                  onClick={() => setHistoryPage((current) => current - 1)}
                >
                  Previous
                </button>
                <span>Page {historyPage}</span>
                <button
                  className="button-secondary"
                  type="button"
                  disabled={historyPage * 10 >= historyCount}
                  onClick={() => setHistoryPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}