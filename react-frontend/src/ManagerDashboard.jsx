import { useEffect, useState } from "react";
import { API_BASE } from "./api";

async function getErrorMessage(response, fallback) {
  const data = await response.json().catch(() => ({}));
  return data.detail || fallback;
}

function ComplaintPhoto({ url, accessToken, title }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;

    async function loadPhoto() {
      setSrc("");
      setFailed(false);

      try {
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Photo could not be loaded");
        }

        objectUrl = URL.createObjectURL(await response.blob());
        setSrc(objectUrl);
      } catch (error) {
        if (error.name !== "AbortError") {
          setFailed(true);
        }
      }
    }

    if (url && accessToken) {
      loadPhoto();
    }

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [url, accessToken]);

  if (failed) return <span>Photo unavailable</span>;
  if (!src) return <span>Loading photo…</span>;

  return <img src={src} alt={`Photo for ${title}`} width="80" />;
}

export default function ManagerDashboard({ accessToken }) {
  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState("Loading complaints...");
  const [updatingId, setUpdatingId] = useState(null);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [ordering, setOrdering] = useState("-created_at");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      page_size: "10",
      ordering,
    });
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);
    if (status) params.set("status", status);

    fetch(`${API_BASE}/api/complaints/?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            await getErrorMessage(response, "Could not load complaints.")
          );
        }
        return response.json();
      })
      .then((data) => {
        setComplaints(data.results);
        setCount(data.count);
        setMessage(
          data.count ? "" : "No complaints match these filters."
        );
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setMessage(error.message);
        }
      });

    return () => controller.abort();
  }, [accessToken, category, ordering, page, search, status]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/api/complaints/summary/`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            await getErrorMessage(response, "Could not load dashboard statistics.")
          );
        }
        return response.json();
      })
      .then(setSummary)
      .catch((error) => {
        if (error.name !== "AbortError") setMessage(error.message);
      });

    return () => controller.abort();
  }, [accessToken]);

  async function updateStatus(complaintId, newStatus) {
    setUpdatingId(complaintId);
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/api/complaints/${complaintId}/status/`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            "Could not update complaint status."
          )
        );
      }

      const updatedComplaint = await response.json();

      setComplaints((current) =>
        current.map((complaint) =>
          complaint.id === updatedComplaint.id
            ? { ...updatedComplaint, photo: complaint.photo }
            : complaint
        )
      );
      setSummary((current) => {
        if (!current) return current;
        const byStatus = { ...current.by_status };
        byStatus[updatedComplaint.status] =
            (byStatus[updatedComplaint.status] || 0) + 1;
        const previousStatus = complaints.find(
            (complaint) => complaint.id === updatedComplaint.id
        )?.status;
        if (previousStatus) {
            byStatus[previousStatus] = Math.max(
              0,
              (byStatus[previousStatus] || 0) - 1
            );
        }
        return { ...current, by_status: byStatus };
      });

      setMessage(`Status updated for "${updatedComplaint.title}".`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="dashboard-main">
      <header className="page-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Complaint reviews</h1>
          <p className="intro">
            Review resident reports and keep each complaint's status up to date.
          </p>
        </div>
        <div className="heading-stamp" aria-hidden="true">CP</div>
      </header>

      {summary && (
        <>
          <section className="stats-grid" aria-label="Complaint statistics">
            <article className="stat-card stat-total">
              <span>Total reports</span>
              <strong>{summary.total}</strong>
            </article>
            <article className="stat-card">
              <span>New</span>
              <strong>{summary.by_status.new || 0}</strong>
            </article>
            <article className="stat-card">
              <span>In progress</span>
              <strong>{summary.by_status.progress || 0}</strong>
            </article>
            <article className="stat-card">
              <span>Resolved</span>
              <strong>{summary.by_status.resolved || 0}</strong>
            </article>
          </section>
          <p className="category-summary">
            By category:{" "}
            {Object.entries(summary.by_category)
              .map(([name, total]) => `${name} ${total}`)
              .join(" · ") || "No reports yet"}
          </p>
        </>
      )}

      <section className="filter-panel" aria-label="Filter complaints">
        <label>
          Search reports
          <input
            type="search"
            value={search}
            placeholder="Title, description, or address"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}>
            <option value="">All categories</option>
            <option value="roads">Roads</option>
            <option value="waste">Waste</option>
            <option value="lighting">Street lighting</option>
            <option value="water">Water supply</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Status
          <select value={status} onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="review">Under review</option>
            <option value="progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
        <label>
          Sort by
          <select value={ordering} onChange={(event) => {
            setOrdering(event.target.value);
            setPage(1);
          }}>
            <option value="-created_at">Newest first</option>
            <option value="created_at">Oldest first</option>
            <option value="priority">Priority</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </section>

      {message && (
        <p
          className={
            message.startsWith("Could not")
              ? "error-message"
              : "notice-message"
          }
          role="status"
        >
          {message}
        </p>
      )}

      {complaints.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Complaint</th>
                <th>Resident</th>
                <th>Category / address</th>
                <th>Review details</th>
                <th>Photo</th>
                <th>Status</th>
                <th>Priority</th>
              </tr>
            </thead>

            <tbody>
              {complaints.map((complaint) => (
                <tr key={complaint.id}>
                  <td>
                    <strong>{complaint.title}</strong>
                    <small>
                      {new Date(complaint.created_at).toLocaleDateString()}
                    </small>
                  </td>

                  <td>{complaint.resident}</td>

                  <td>
                    <span className="capitalize">{complaint.category}</span>
                    <small>{complaint.address}</small>
                    {complaint.latitude != null && complaint.longitude != null && (
                      <a
                        className="map-link"
                        href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=16/${complaint.latitude}/${complaint.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View map
                      </a>
                    )}
                  </td>

                  <td className="review-details">{complaint.description}</td>

                  <td>
                    {complaint.photo ? (
                      <ComplaintPhoto
                        url={complaint.photo}
                        accessToken={accessToken}
                        title={complaint.title}
                      />
                    ) : (
                      "No photo"
                    )}
                  </td>

                  <td>
                    <select
                      aria-label={`Status for ${complaint.title}`}
                      value={complaint.status}
                      disabled={updatingId === complaint.id}
                      onChange={(event) =>
                        updateStatus(complaint.id, event.target.value)
                      }
                    >
                      <option value="new">New</option>
                      <option value="review">Under review</option>
                      <option value="progress">In progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </td>

                  <td>
                    <span
                      className={`priority priority-${complaint.priority}`}
                    >
                      {complaint.priority}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span>{count} report{count === 1 ? "" : "s"}</span>
        <div>
          <button
            className="button-secondary"
            type="button"
            disabled={page === 1}
            onClick={() => setPage((current) => current - 1)}
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            className="button-secondary"
            type="button"
            disabled={page * 10 >= count}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </main>
  );
}