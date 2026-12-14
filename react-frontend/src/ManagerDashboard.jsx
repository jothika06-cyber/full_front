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
  const [message, setMessage] = useState("Loading complaints...");
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_BASE}/api/complaints/`, {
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
        setComplaints(data);
        setMessage(
          data.length ? "" : "No complaints have been submitted yet."
        );
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setMessage(error.message);
        }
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

      setMessage(`Status updated for "${updatedComplaint.title}".`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main>
      <p className="eyebrow">ADMINISTRATION</p>
      <h1>Complaint reviews</h1>
      <p className="intro">
        Review resident reports and keep each complaint's status up to date.
      </p>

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
    </main>
  );
}