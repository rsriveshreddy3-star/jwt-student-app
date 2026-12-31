import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import "./App.css";

const API = "https://jwt-student-app-pt0q.onrender.com/api";

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #ff6b6b, #feca57)",
  "linear-gradient(135deg, #5f27cd, #48dbfb)",
  "linear-gradient(135deg, #ff9ff3, #f368e0)",
  "linear-gradient(135deg, #1dd1a1, #10ac84)",
  "linear-gradient(135deg, #ff9f43, #ee5253)",
  "linear-gradient(135deg, #54a0ff, #5f27cd)",
];

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "?";
}

function getAvatarGradient(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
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

    // Helpful hint if Render free tier is waking up
    const wakeTimer = setTimeout(() => setWakingServer(true), 3500);

    try {
      const response = await axios.post(`${API}/login`, {
        username,
        password,
      });

      const receivedToken = response.data.token;
      localStorage.setItem("token", receivedToken);
      setToken(receivedToken);
      showToast(`Welcome back, ${username}!`, "success");

      await fetchStudents(receivedToken);
    } catch (error) {
      showToast(
        error.response?.data?.message || "Login failed. Check credentials.",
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
        showToast("Session expired. Please log in again.", "error");
      } else {
        showToast(
          error.response?.data?.message || "Unable to fetch students",
          "error"
        );
      }
    } finally {
      setLoadingStudents(false);
    }
  };

  // Add a student
  const addStudent = async (e) => {
    e.preventDefault();
    if (!name.trim() || !course.trim()) return;
    setAddingStudent(true);

    try {
      await axios.post(
        `${API}/students`,
        { name: name.trim(), course: course.trim() },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setName("");
      setCourse("");
      showToast("Student added successfully!", "success");
      await fetchStudents();
    } catch (error) {
      showToast(
        error.response?.data?.message || "Unable to add student",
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
      showToast("Student removed.", "info");
    } catch (error) {
      showToast(
        error.response?.data?.message || "Delete failed",
        "error"
      );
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
    showToast("Logged out securely.", "info");
  };

  // Derived stats & filtered list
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
      {/* Animated Colorful Background */}
      <div className="bg-canvas" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="orb orb-4" />
      </div>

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
          <div className="glass-card login-card animate-pop">
            <div className="brand-badge">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>

            <h1 className="hero-title">Student Hub</h1>
            <p className="hero-subtitle">
              JWT-Protected Student Management Portal
            </p>

            <form onSubmit={handleLogin} className="login-form">
              <div className="input-group">
                <label htmlFor="username">Username</label>
                <div className="input-wrap">
                  <span className="input-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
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
              </div>

              <div className="input-group">
                <label htmlFor="password">Password</label>
                <div className="input-wrap">
                  <span className="input-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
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
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary btn-glow"
                disabled={loadingLogin}
              >
                {loadingLogin ? (
                  <span className="btn-loading">
                    <span className="spinner" />
                    {wakingServer ? "Waking up server..." : "Signing in..."}
                  </span>
                ) : (
                  "Sign In to Dashboard"
                )}
              </button>

              {wakingServer && (
                <p className="wake-hint">
                  Render free server is spinning up—this takes ~30 seconds on first visit.
                </p>
              )}
            </form>
          </div>
        </main>
      ) : (
        /* ================= DASHBOARD VIEW ================= */
        <main className="dashboard-wrapper">
          {/* Top Navigation Bar */}
          <header className="glass-card topbar animate-slide-down">
            <div className="topbar-left">
              <div className="brand-badge small">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <h1 className="topbar-title">Student Hub</h1>
                <span className="topbar-sub">Secure JWT Dashboard</span>
              </div>
            </div>

            <div className="topbar-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fetchStudents()}
                disabled={loadingStudents}
              >
                <span className={`refresh-icon ${loadingStudents ? "spin" : ""}`}>
                  ↻
                </span>
                Refresh
              </button>
              <button type="button" className="btn-danger-soft" onClick={logout}>
                Logout
              </button>
            </div>
          </header>

          {/* Colorful Stats Row */}
          <section className="stats-grid">
            <div className="stat-card stat-purple animate-pop" style={{ animationDelay: "0.05s" }}>
              <span className="stat-label">Total Students</span>
              <strong className="stat-value">{students.length}</strong>
              <span className="stat-pill">Live Records</span>
            </div>

            <div className="stat-card stat-cyan animate-pop" style={{ animationDelay: "0.12s" }}>
              <span className="stat-label">Active Courses</span>
              <strong className="stat-value">{uniqueCourses}</strong>
              <span className="stat-pill">Enrolled Tracks</span>
            </div>

            <div className="stat-card stat-pink animate-pop" style={{ animationDelay: "0.19s" }}>
              <span className="stat-label">Auth Security</span>
              <strong className="stat-value stat-status">
                <span className="pulse-dot" /> JWT Active
              </strong>
              <span className="stat-pill">Bearer Token</span>
            </div>
          </section>

          {/* Add Student Card */}
          <section className="glass-card panel animate-pop" style={{ animationDelay: "0.22s" }}>
            <div className="panel-header">
              <h2>Add New Student</h2>
              <span className="panel-tag">Instant Sync</span>
            </div>

            <form onSubmit={addStudent} className="add-grid">
              <input
                type="text"
                placeholder="Student Full Name (e.g., Aarav Sharma)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Course (e.g., Computer Science)"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                required
              />
              <button
                type="submit"
                className="btn-primary btn-glow"
                disabled={addingStudent}
              >
                {addingStudent ? (
                  <span className="btn-loading">
                    <span className="spinner" /> Adding...
                  </span>
                ) : (
                  "+ Add Student"
                )}
              </button>
            </form>
          </section>

          {/* Student List Card */}
          <section className="glass-card panel animate-pop" style={{ animationDelay: "0.28s" }}>
            <div className="panel-header list-header">
              <div>
                <h2>Student Directory</h2>
                <p className="panel-desc">
                  Showing {filteredStudents.length} of {students.length} students
                </p>
              </div>

              <div className="search-wrap">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  placeholder="Search name, course, or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {loadingStudents && students.length === 0 ? (
              <div className="empty-state">
                <div className="spinner dark" />
                <p>Loading student records...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🎓</div>
                <h3>
                  {students.length === 0
                    ? "No students yet"
                    : "No matching students"}
                </h3>
                <p>
                  {students.length === 0
                    ? "Add your first student using the form above."
                    : "Try a different search keyword."}
                </p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Student</th>
                      <th>Course</th>
                      <th className="align-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, index) => (
                      <tr
                        key={student.id}
                        className="student-row"
                        style={{ animationDelay: `${Math.min(index * 0.04, 0.4)}s` }}
                      >
                        <td>
                          <span className="id-chip">#{student.id}</span>
                        </td>
                        <td>
                          <div className="student-cell">
                            <span
                              className="avatar"
                              style={{ background: getAvatarGradient(student.name) }}
                            >
                              {getInitials(student.name)}
                            </span>
                            <span className="student-name">{student.name}</span>
                          </div>
                        </td>
                        <td>
                          <span className="course-badge">{student.course}</span>
                        </td>
                        <td className="align-right">
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => deleteStudent(student.id)}
                            disabled={deletingId === student.id}
                          >
                            {deletingId === student.id ? "Removing..." : "Delete"}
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
