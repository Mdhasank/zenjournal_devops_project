import React, { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:5000/api';

const MOODS = [
  { value: 'excited', emoji: '😄', label: 'Excited' },
  { value: 'happy', emoji: '😊', label: 'Happy' },
  { value: 'neutral', emoji: '🙂', label: 'Neutral' },
  { value: 'sad', emoji: '😕', label: 'Meh' },
  { value: 'angry', emoji: '😢', label: 'Down' }
];

function App() {
  // Theme state
  const [theme, setTheme] = useState('light');

  // Core data states
  const [entries, setEntries] = useState([]);
  const [stats, setStats] = useState({ total: 0, streak: 0, moods: {} });
  const [backendConnected, setBackendConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form states
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('neutral');
  const [tags, setTags] = useState('');

  // Editing state
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ date: '', title: '', content: '', mood: '', tags: '' });

  // Filtering and pagination states (Server-side)
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMoodFilter, setActiveMoodFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [totalPages, setTotalPages] = useState(1);

  // Initialize Theme on Mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('zen-theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
    loadStats();
  }, []);

  // Fetch entries when pagination, sorting, or filter states change
  useEffect(() => {
    loadEntries();
  }, [page, limit, searchQuery, activeMoodFilter, startDate, endDate, sortBy]);

  // Load stats separately on mutations
  const loadStats = async () => {
    try {
      const statsRes = await fetch(`${API_URL}/entries/stats`);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
    } catch (err) {
      console.error('Error fetching statistics:', err);
    }
  };

  // Main fetch function for entries
  const loadEntries = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('page', page);
      params.append('limit', limit);
      if (searchQuery) params.append('search', searchQuery);
      if (activeMoodFilter) params.append('mood', activeMoodFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (sortBy) params.append('sort', sortBy);

      const response = await fetch(`${API_URL}/entries?${params.toString()}`);
      if (response.ok) {
        setBackendConnected(true);
        const data = await response.json();
        setEntries(data.entries || []);
        setTotalPages(data.pagination?.totalPages || 1);
      } else {
        setBackendConnected(false);
      }
    } catch (error) {
      console.error('Failed to connect to backend server:', error);
      setBackendConnected(false);
    } finally {
      setLoading(false);
    }
  };

  // Toggle Dark/Light Mode
  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('zen-theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  // Create Entry
  const handleSubmitEntry = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    try {
      const response = await fetch(`${API_URL}/entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, title, content, mood, tags })
      });

      if (response.ok) {
        // Reset form
        setTitle('');
        setContent('');
        setMood('neutral');
        setTags('');
        setDate(new Date().toISOString().split('T')[0]);
        
        // Reset to page 1 to see the new entry
        if (page === 1) {
          loadEntries();
        } else {
          setPage(1);
        }
        loadStats();
      } else {
        const err = await response.json();
        alert(err.error || 'Failed to save entry');
      }
    } catch (err) {
      console.error('Error submitting entry:', err);
      alert('Error connecting to backend.');
    }
  };

  // Start Editing
  const startEdit = (entry) => {
    setEditingId(entry.id);
    const formattedDate = new Date(entry.date).toISOString().split('T')[0];
    setEditForm({
      date: formattedDate,
      title: entry.title,
      content: entry.content,
      mood: entry.mood,
      tags: entry.tags || ''
    });
  };

  // Cancel Editing
  const cancelEdit = () => {
    setEditingId(null);
  };

  // Save Edits
  const handleSaveEdit = async (e, id) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_URL}/entries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });

      if (response.ok) {
        setEditingId(null);
        loadEntries();
        loadStats();
      } else {
        const err = await response.json();
        alert(err.error || 'Failed to update entry');
      }
    } catch (err) {
      console.error('Error saving edits:', err);
    }
  };

  // Delete Entry
  const handleDeleteEntry = async (id) => {
    if (!window.confirm('Are you sure you want to delete this journal entry?')) return;

    try {
      const response = await fetch(`${API_URL}/entries/${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        loadEntries();
        loadStats();
      } else {
        alert('Failed to delete entry.');
      }
    } catch (err) {
      console.error('Error deleting entry:', err);
    }
  };

  // Align client-side filteredEntries with entries state
  const filteredEntries = entries;

  // Calculate mood stats percentages
  const totalLoggedMoods = Object.values(stats.moods).reduce((a, b) => a + b, 0) || 1;

  const getMoodPercentage = (moodValue) => {
    const count = stats.moods[moodValue] || 0;
    return Math.round((count / totalLoggedMoods) * 100);
  };

  // Format Date for Card Displays
  const formatDateDisplay = (dateString) => {
    const dateObj = new Date(dateString);
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC' // Keep date aligned with database string
    });
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-title-section">
          <h1>Zen Journal</h1>
          <p>Mindful reflections & daily emotional mapping</p>
        </div>
        <div className="header-controls">
          <div className="status-badge">
            <div className={`status-dot ${backendConnected ? 'connected' : ''}`} />
            <span>{backendConnected ? 'Database Connected' : 'Local Server Offline'}</span>
          </div>
          <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle Theme">
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </div>
      </header>

      {/* Main Status Notification for Offline Server */}
      {!backendConnected && !loading && (
        <div className="glass-card" style={{ borderLeft: '6px solid #ef4444', backgroundColor: 'rgba(239, 68, 68, 0.05)' }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: '#b91c1c' }}>Database connection missing!</h2>
          <p style={{ fontSize: '0.9rem' }}>
            The app cannot fetch or save journal entries because the backend Node server on port 5000 is not running, or cannot reach your MongoDB database. 
            <br />
            <strong>To fix this:</strong>
            <ol style={{ margin: '0.5rem 0 0 1.25rem' }}>
              <li>Ensure your MongoDB service is started (port 27017).</li>
              <li>Ensure MongoDB database <code>zen_journal</code> is accessible.</li>
              <li>Configure database parameters in <code>backend/.env</code> if different from defaults.</li>
              <li>Run <code>npm run dev</code> inside the <code>backend</code> directory to spin up the API.</li>
            </ol>
          </p>
        </div>
      )}

      {/* Grid Dashboard */}
      <main className="dashboard-grid">
        {/* Left Side: Create Entry + Stats */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Write Entry */}
          <div className="glass-card">
            <h2 className="card-title">Reflect & Log</h2>
            <form className="journal-form" onSubmit={handleSubmitEntry}>
              <div className="form-group">
                <label>How are you feeling today?</label>
                <div className="mood-selector">
                  {MOODS.map((m) => (
                    <div
                      key={m.value}
                      className={`mood-option ${mood === m.value ? `active ${m.value}` : ''}`}
                      onClick={() => setMood(m.value)}
                    >
                      <span className="mood-emoji">{m.emoji}</span>
                      <span className="mood-label">{m.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="entry-date">Date</label>
                <input
                  type="date"
                  id="entry-date"
                  className="input-field"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="entry-title">Title</label>
                <input
                  type="text"
                  id="entry-title"
                  className="input-field"
                  placeholder="Today in one sentence..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="entry-content">Reflections</label>
                <textarea
                  id="entry-content"
                  className="input-field"
                  placeholder="What is on your mind? How did you spend your energy?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="entry-tags">Tags (comma-separated)</label>
                <input
                  type="text"
                  id="entry-tags"
                  className="input-field"
                  placeholder="coding, nature, reading, etc."
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={!backendConnected}>
                Save Log 🖋️
              </button>
            </form>
          </div>

          {/* Insights Board */}
          <div className="glass-card">
            <h2 className="card-title">Mindful Insights</h2>
            <div className="insights-row">
              <div className="stat-box">
                <div className="stat-val">{stats.total}</div>
                <div className="stat-lbl">Logs</div>
              </div>
              <div className="stat-box">
                <div className="stat-val">{stats.streak} 🔥</div>
                <div className="stat-lbl">Streak</div>
              </div>
            </div>

            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-primary)' }}>
              Mood Distribution
            </h3>
            <div className="mood-dist-list">
              {MOODS.map((m) => {
                const percentage = getMoodPercentage(m.value);
                const count = stats.moods[m.value] || 0;
                return (
                  <div key={m.value} className="mood-dist-item">
                    <div className="mood-dist-emoji-wrap" title={m.label}>{m.emoji}</div>
                    <div className="mood-dist-track">
                      <div 
                        className={`mood-dist-fill ${m.value}`} 
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <div className="mood-dist-count">{count}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Side: Filters + Timeline Feed */}
        <section className="timeline-section">

          {/* Advanced Filter Panel */}
          <div className="filters-panel">
            {/* Row 1: Search */}
            <div className="search-wrap">
              <input
                type="text"
                placeholder="🔍  Search title, content, or tags..."
                className="input-field search-input"
                value={searchQuery}
                onChange={(e) => { setPage(1); setSearchQuery(e.target.value); }}
              />
            </div>

            {/* Row 2: Mood chips */}
            <div className="mood-filter-chips">
              <button
                className={`filter-chip ${activeMoodFilter === '' ? 'active' : ''}`}
                onClick={() => { setPage(1); setActiveMoodFilter(''); }}
              >
                All Moods
              </button>
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  className={`filter-chip ${activeMoodFilter === m.value ? 'active' : ''}`}
                  onClick={() => { setPage(1); setActiveMoodFilter(m.value); }}
                >
                  {m.emoji} {m.label}
                </button>
              ))}
            </div>

            {/* Row 3: Date range + Sort + Per-page */}
            <div className="advanced-filters-row">
              <div className="date-range-group">
                <label className="filter-label">From</label>
                <input
                  type="date"
                  className="input-field filter-date-input"
                  value={startDate}
                  onChange={(e) => { setPage(1); setStartDate(e.target.value); }}
                />
                <label className="filter-label">To</label>
                <input
                  type="date"
                  className="input-field filter-date-input"
                  value={endDate}
                  onChange={(e) => { setPage(1); setEndDate(e.target.value); }}
                />
              </div>

              <div className="sort-group">
                <label className="filter-label" htmlFor="sort-select">Sort</label>
                <select
                  id="sort-select"
                  className="input-field filter-select"
                  value={sortBy}
                  onChange={(e) => { setPage(1); setSortBy(e.target.value); }}
                >
                  <option value="date_desc">Date ↓ Newest</option>
                  <option value="date_asc">Date ↑ Oldest</option>
                  <option value="title_asc">Title A→Z</option>
                  <option value="title_desc">Title Z→A</option>
                  <option value="mood_asc">Mood A→Z</option>
                  <option value="mood_desc">Mood Z→A</option>
                </select>
              </div>

              <div className="sort-group">
                <label className="filter-label" htmlFor="limit-select">Per page</label>
                <select
                  id="limit-select"
                  className="input-field filter-select"
                  value={limit}
                  onChange={(e) => { setPage(1); setLimit(parseInt(e.target.value, 10)); }}
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              {(searchQuery || activeMoodFilter || startDate || endDate) && (
                <button
                  className="btn btn-secondary clear-all-btn"
                  onClick={() => {
                    setPage(1);
                    setSearchQuery('');
                    setActiveMoodFilter('');
                    setStartDate('');
                    setEndDate('');
                  }}
                >
                  ✕ Clear All
                </button>
              )}
            </div>
          </div>

          {/* Timeline Feed */}
          <div className="timeline-list">
            {loading ? (
              <div className="empty-state">
                <div className="empty-icon">⏳</div>
                <h3>Loading entries...</h3>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🍃</div>
                <h3>No entries found</h3>
                <p>Try logging your first reflection or resetting filters.</p>
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const currentMood = MOODS.find((m) => m.value === entry.mood) || MOODS[2];
                const isEditing = editingId === entry.id;

                if (isEditing) {
                  return (
                    <div key={entry.id} className="glass-card edit-form-wrap">
                      <form onSubmit={(e) => handleSaveEdit(e, entry.id)} className="journal-form">
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          Edit Entry
                        </h3>
                        <div className="form-group">
                          <label>Mood</label>
                          <div className="mood-selector">
                            {MOODS.map((m) => (
                              <div
                                key={m.value}
                                className={`mood-option ${editForm.mood === m.value ? `active ${m.value}` : ''}`}
                                onClick={() => setEditForm({ ...editForm, mood: m.value })}
                              >
                                <span className="mood-emoji">{m.emoji}</span>
                                <span className="mood-label">{m.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="form-group">
                          <label>Date</label>
                          <input
                            type="date"
                            className="input-field"
                            value={editForm.date}
                            onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Title</label>
                          <input
                            type="text"
                            className="input-field"
                            value={editForm.title}
                            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Reflections</label>
                          <textarea
                            className="input-field"
                            value={editForm.content}
                            onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Tags</label>
                          <input
                            type="text"
                            className="input-field"
                            value={editForm.tags}
                            onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })}
                          />
                        </div>

                        <div className="edit-actions">
                          <button type="button" className="btn btn-secondary" onClick={cancelEdit}>
                            Cancel
                          </button>
                          <button type="submit" className="btn btn-primary">
                            Save Changes
                          </button>
                        </div>
                      </form>
                    </div>
                  );
                }

                return (
                  <article key={entry.id} className={`journal-card ${entry.mood}`}>
                    <div className="card-header">
                      <div className="card-meta">
                        <span className="card-date">{formatDateDisplay(entry.date)}</span>
                        <h3 className="card-title-text">{entry.title}</h3>
                      </div>
                      <span className="card-mood-indicator" title={currentMood.label}>
                        {currentMood.emoji}
                      </span>
                    </div>

                    <div className="card-body">{entry.content}</div>

                    <div className="card-footer">
                      <div className="card-tags">
                        {entry.tags
                          ? entry.tags.split(',').map((tag) => (
                              <span key={tag} className="tag-badge">
                                #{tag.trim()}
                              </span>
                            ))
                          : <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>No tags</span>}
                      </div>

                      <div className="card-actions">
                        <button className="btn-edit" onClick={() => startEdit(entry)}>
                          Edit
                        </button>
                        <button className="btn-danger" onClick={() => handleDeleteEntry(entry.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          {!loading && totalPages > 1 && (
            <div className="pagination-bar">
              <button
                className="page-btn page-nav"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Previous page"
              >
                ← Prev
              </button>

              <div className="page-numbers">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .reduce((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) acc.push('…');
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === '…' ? (
                      <span key={`ellipsis-${idx}`} className="page-ellipsis">…</span>
                    ) : (
                      <button
                        key={item}
                        className={`page-btn ${page === item ? 'active' : ''}`}
                        onClick={() => setPage(item)}
                        aria-label={`Page ${item}`}
                        aria-current={page === item ? 'page' : undefined}
                      >
                        {item}
                      </button>
                    )
                  )}
              </div>

              <button
                className="page-btn page-nav"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label="Next page"
              >
                Next →
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <p>Built as a Three-Tier App with Vite, Node.js (Express), and MongoDB</p>
      </footer>
    </div>
  );
}

export default App;
