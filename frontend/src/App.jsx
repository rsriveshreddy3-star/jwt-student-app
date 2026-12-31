import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import "./App.css";

const API = "https://jwt-student-app-pt0q.onrender.com/api";

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [students, setStudents] = useState([]);
  const [name, setName] = useState("");
  const [course, setCourse] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [toast, setToast] = useState(null);
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [addingStudent, setAddingStudent] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [wakingServer, setWakingServer] = useState(false);

  const showToast = (text, type = "success") => {
    setToast({ text, type, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Auto-fetch students if already logged in
  useEffect(() => {
    if (token) {
      fetchStudents(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Login and receive the JWT from Express
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoadingLogin(true);
    setWakingServer(false);

    const wakeTimer = setTimeout(() => setWakingServer(true), 3500);

    try {
      const response = await axios.post(`${API}/login`, {
        username,
        password,
      });

      const receivedToken = response.data.token;
      localStorage.setItem("token", receivedToken);
      setToken(receivedToken);
      showToast(`Welcome back, ${username}.`, "success");

      await fetchStudents(receivedToken);
    } catch (error) {
      showToast(
        error.response?.data?.message || "Authentication failed. Check credentials.",
        "error"
      );
    } finally {
      clearTimeout(wakeTimer);
      setLoadingLogin(false);
      setWakingServer(false);
    }
  };

  // Call a protected API with the Bearer token
  const fetchStudents = async (jwtToken = token) => {
    if (!jwtToken) return;
    setLoadingStudents(true);
    try {
      const response = await axios.get(`${API}/students`, {
        headers: {
          Authorization: `Bearer ${jwtToken}`,
        },
      });
      setStudents(response.data.students || []);
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        localStorage.removeItem("token");
        setToken("");
        setStudents([]);
        showToast("Session expired. Please sign in again.", "error");
      } else {
        showToast(
          error.response?.data?.message || "Unable to fetch records.",
          "error"
        );
      }
    } finally {
      setLoadingStudents(false);
    }
  };

  // Add a student (with duplicate prevention)
  const addStudent = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCourse = course.trim();
    if (!trimmedName || !trimmedCourse) return;

    // Prevent duplicate records (same name & course, case-insensitive)
    const isDuplicate = students.some(
      (s) =>
        (s.name || "").trim().toLowerCase() === trimmedName.toLowerCase() &&
        (s.course || "").trim().toLowerCase() === trimmedCourse.toLowerCase()
    );

    if (isDuplicate) {
      showToast(
        `Duplicate entry blocked: "${trimmedName}" is already enrolled in ${trimmedCourse}.`,
        "error"
      );
      return;
    }

    setAddingStudent(true);
    try {
      await axios.post(
        `${API}/students`,
        { name: trimmedName, course: trimmedCourse },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setName("");
      setCourse("");
      showToast("Student record added to registry.", "success");
      await fetchStudents();
    } catch (error) {
      showToast(
        error.response?.data?.message || "Unable to add student.",
        "error"
      );
    } finally {
      setAddingStudent(false);
    }
  };

  // Delete a student
  const deleteStudent = async (id) => {
    setDeletingId(id);
    try {
      await axios.delete(`${API}/students/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await fetchStudents();
      showToast("Record removed from registry.", "info");
    } catch (error) {
      showToast(error.response?.data?.message || "Delete failed.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem("token");
    setToken("");
    setStudents([]);
    setUsername("");
    setPassword("");
    setSearchTerm("");
    showToast("Signed out securely.", "info");
  };

  const uniqueCourses = useMemo(() => {
    const set = new Set(
      students.map((s) => (s.course || "").trim().toLowerCase()).filter(Boolean)
    );
    return set.size;
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        String(s.id).toLowerCase().includes(q) ||
        (s.name || "").toLowerCase().includes(q) ||
        (s.course || "").toLowerCase().includes(q)
    );
  }, [students, searchTerm]);

  return (
    <div className="app-shell">
      {/* Subtle Luxury Ambient Background */}
      <div className="bg-luxury" aria-hidden="true" />

      {/* Floating Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          className={`toast toast-${toast.type}`}
          onClick={() => setToast(null)}
          role="status"
        >
          <span className="toast-dot" />
          <span>{toast.text}</span>
        </div>
      )}

      {!token ? (
        /* ================= LOGIN VIEW ================= */
        <main className="login-wrapper">
          <div className="lux-card login-card animate-fade-up">
            <div className="crest-mark">
              <span>S</span>
            </div>

            <span className="eyebrow">Executive Portal</span>
            <h1 className="hero-title">Student Registry</h1>
            <p className="hero-subtitle">
              Authenticate with your credentials to access protected records.
            </p>

            <form onSubmit={handleLogin} className="login-form">
              <div className="input-group">
                <label htmlFor="username">Username</label>
                <input
                  id="username"
                  type="text"
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                />
              </div>

              <div className="input-group">
                <label htmlFor="password">Password</label>
                <div className="input-wrap">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-gold"
                disabled={loadingLogin}
              >
                {loadingLogin ? (
                  <span className="btn-loading">
                    <span className="spinner" />
                    {wakingServer ? "Waking server..." : "Authenticating..."}
                  </span>
                ) : (
                  "Sign In"
                )}
              </button>

              {wakingServer && (
                <p className="wake-hint">
                  Initializing Render server—this takes ~30 seconds on first visit.
                </p>
              )}
            </form>
          </div>
        </main>
      ) : (
        /* ================= DASHBOARD VIEW ================= */
        <main className="dashboard-wrapper">
          {/* Top Navigation Bar */}
          <header className="lux-card topbar animate-fade-down">
            <div className="topbar-left">
              <div
                className="crest-mark"
                style={{ width: 46, height: 46, margin: 0, fontSize: "1.3rem" }}
              >
                <span>S</span>
              </div>
              <div>
                <span className="eyebrow small">Academic Administration</span>
                <h1 className="topbar-title">Student Registry</h1>
              </div>
            </div>

            <div className="topbar-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={() => fetchStudents()}
                disabled={loadingStudents}
              >
                <span className={`refresh-icon ${loadingStudents ? "spin" : ""}`}>
                  ↻
                </span>
                Sync
              </button>
              <button type="button" className="btn-ghost-danger" onClick={logout}>
                Sign Out
              </button>
            </div>
          </header>

          {/* Executive Metrics Row */}
          <section className="stats-grid">
            <div className="lux-card stat-card animate-fade-up" style={{ animationDelay: "0.05s" }}>
              <span className="stat-label">Total Enrolled</span>
              <strong className="stat-value">{students.length}</strong>
              <span className="stat-sub">Verified student profiles</span>
            </div>

            <div className="lux-card stat-card animate-fade-up" style={{ animationDelay: "0.12s" }}>
              <span className="stat-label">Active Disciplines</span>
              <strong className="stat-value">{uniqueCourses}</strong>
              <span className="stat-sub">Distinct academic courses</span>
            </div>

            <div className="lux-card stat-card animate-fade-up" style={{ animationDelay: "0.19s" }}>
              <span className="stat-label">Security Status</span>
              <strong className="stat-value stat-status">
                <span className="gold-dot" /> Encrypted
              </strong>
              <span className="stat-sub">JWT Bearer Session Active</span>
            </div>
          </section>

          {/* Add Student Panel */}
          <section className="lux-card panel animate-fade-up" style={{ animationDelay: "0.22s" }}>
            <div className="panel-header">
              <div>
                <h2 className="luxury-heading sm">Register New Student</h2>
                <p className="panel-desc">
                  Duplicate name and course combinations are automatically prevented.
                </p>
              </div>
              <span className="gold-badge">Unique Validation</span>
            </div>

            <form onSubmit={addStudent} className="add-grid">
              <input
                type="text"
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Course / Discipline"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                required
              />
              <button
                type="submit"
                className="btn-gold"
                disabled={addingStudent}
              >
                {addingStudent ? (
                  <span className="btn-loading">
                    <span className="spinner" /> Saving...
                  </span>
                ) : (
                  "Add Record"
                )}
              </button>
            </form>
          </section>

          {/* Student Directory Panel */}
          <section className="lux-card panel animate-fade-up" style={{ animationDelay: "0.28s" }}>
            <div className="panel-header list-header">
              <div>
                <h2 className="luxury-heading sm">Student Directory</h2>
                <p className="panel-desc">
                  Displaying {filteredStudents.length} of {students.length} records
                </p>
              </div>

              <div className="search-wrap">
                <input
                  type="text"
                  placeholder="Search by name, course, or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {loadingStudents && students.length === 0 ? (
              <div className="empty-state">
                <div className="spinner gold" />
                <p>Retrieving registry records...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="empty-state">
                <h3 className="luxury-heading xs">
                  {students.length === 0
                    ? "Registry is Empty"
                    : "No Matching Records"}
                </h3>
                <p>
                  {students.length === 0
                    ? "Use the registration form above to add your first student."
                    : "Refine your search query to locate a student."}
                </p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="lux-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Student Name</th>
                      <th>Discipline</th>
                      <th className="align-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student) => (
                      <tr key={student.id} className="student-row">
                        <td>
                          <span className="id-chip">#{student.id}</span>
                        </td>
                        <td>
                          <div className="student-cell">
                            <span className="avatar">{getInitials(student.name)}</span>
                            <span className="student-name">{student.name}</span>
                          </div>
                        </td>
                        <td>
                          <span className="course-pill">{student.course}</span>
                        </td>
                        <td className="align-right">
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => deleteStudent(student.id)}
                            disabled={deletingId === student.id}
                          >
                            {deletingId === student.id ? "Removing..." : "Remove"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

export default App;
