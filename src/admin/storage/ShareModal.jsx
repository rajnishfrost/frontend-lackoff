import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { FaTimes, FaLink, FaEnvelope, FaCopy, FaTrash, FaCheck, FaShareAlt, FaUser } from 'react-icons/fa';
import { useAuth, STORAGE_APP_URL } from './storageAuth';
import Toast from './Toast';
import './ShareModal.css';

// item can be:
// { id, type, name } — for DB files/folders
// { systemPath, type, name } — for system storage files/folders
const ShareModal = ({ show, onClose, item }) => {
  const isSystem = item?.systemPath ? true : false;
  const { API_URL, getAuthHeaders } = useAuth();
  const [activeTab, setActiveTab] = useState('email');
  const [emails, setEmails] = useState('');
  const [accessType, setAccessType] = useState('view');
  const [loading, setLoading] = useState(false);
  const [existingShares, setExistingShares] = useState([]);
  const [publicShare, setPublicShare] = useState(null);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // User suggestions
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const suggestionsRef = useRef(null);
  const searchTimerRef = useRef(null);

  useEffect(() => {
    if (show && item) {
      fetchExistingShares();
      setSelectedEmails([]);
      setEmails('');
      setSuggestions([]);
    }
  }, [show, item]);

  useEffect(() => {
    if (show) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [show]);

  // Close suggestions on click outside
  useEffect(() => {
    const handleClick = (e) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  const searchUsers = useCallback(async (query) => {
    if (!query || query.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    try {
      const response = await axios.get(`${API_URL}/shares/search-users?q=${encodeURIComponent(query)}`, {
        headers: getAuthHeaders()
      });
      // Filter out already selected emails
      const filtered = response.data.filter(u => !selectedEmails.includes(u.email));
      setSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
    } catch (error) {
      console.error('Search users error:', error);
    }
  }, [API_URL, getAuthHeaders, selectedEmails]);

  const handleEmailInputChange = (value) => {
    setEmails(value);
    // Debounce search — get the last part after comma
    const parts = value.split(',');
    const currentInput = parts[parts.length - 1].trim();

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      searchUsers(currentInput);
    }, 300);
  };

  const selectSuggestion = (user) => {
    setSelectedEmails(prev => [...prev, user.email]);
    setEmails('');
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const removeSelectedEmail = (email) => {
    setSelectedEmails(prev => prev.filter(e => e !== email));
  };

  const fetchExistingShares = async () => {
    try {
      const url = isSystem
        ? `${API_URL}/shares/system/item?itemPath=${encodeURIComponent(item.systemPath)}`
        : `${API_URL}/shares/item/${item.type}/${item.id}`;
      const response = await axios.get(url, { headers: getAuthHeaders() });
      const shares = response.data;
      const priv = shares.find(s => s.shareType === 'private');
      const pub = shares.find(s => s.shareType === 'public');
      setExistingShares(priv ? priv.sharedWith : []);
      setPublicShare(pub || null);
      if (priv) {
        // Store the private share ID for remove-user
        setExistingShares(priv.sharedWith.map(s => ({ ...s, shareId: priv._id })));
      }
    } catch (error) {
      console.error('Fetch shares error:', error);
    }
  };

  const handleEmailShare = async (e) => {
    e.preventDefault();
    // Combine selected chips + any text in input
    const manualEmails = emails.split(',').map(e => e.trim()).filter(e => e);
    const emailList = [...selectedEmails, ...manualEmails];
    if (emailList.length === 0) return;

    setLoading(true);
    try {
      const endpoint = isSystem ? `${API_URL}/shares/system/private` : `${API_URL}/shares/private`;
      const body = isSystem
        ? { itemPath: item.systemPath, itemType: item.type, emails: emailList, accessType }
        : { itemId: item.id, itemType: item.type, emails: emailList, accessType };
      await axios.post(endpoint, body, { headers: getAuthHeaders() });

      showToast(`Shared with ${emailList.length} user(s)`, 'success');
      setEmails('');
      setSelectedEmails([]);
      fetchExistingShares();
    } catch (error) {
      showToast(error.response?.data?.error || 'Failed to share', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveUser = async (email, shareId) => {
    try {
      await axios.patch(`${API_URL}/shares/${shareId}/remove-user`, { email }, {
        headers: getAuthHeaders()
      });
      showToast('User removed', 'success');
      fetchExistingShares();
    } catch (error) {
      showToast('Failed to remove user', 'error');
    }
  };

  const handleCreatePublicLink = async () => {
    setLoading(true);
    try {
      const endpoint = isSystem ? `${API_URL}/shares/system/public` : `${API_URL}/shares/public`;
      const body = isSystem
        ? { itemPath: item.systemPath, itemType: item.type }
        : { itemId: item.id, itemType: item.type };
      const response = await axios.post(endpoint, body, { headers: getAuthHeaders() });

      setPublicShare(response.data);
      showToast('Public link created', 'success');
    } catch (error) {
      showToast('Failed to create public link', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePublicLink = async () => {
    if (!publicShare) return;
    try {
      await axios.delete(`${API_URL}/shares/${publicShare._id}`, {
        headers: getAuthHeaders()
      });
      setPublicShare(null);
      showToast('Public link removed', 'success');
    } catch (error) {
      showToast('Failed to remove public link', 'error');
    }
  };

  const getPublicUrl = () => {
    if (!publicShare) return '';
    const baseUrl = STORAGE_APP_URL; // public links open in the Storage app
    return `${baseUrl}/public/${publicShare.publicToken}`;
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getPublicUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!show || !item) return null;

  return (
    <div className="share-modal-overlay" onClick={onClose}>
      <div className="share-modal" onClick={e => e.stopPropagation()}>
        <div className="share-modal-header">
          <h3><FaShareAlt /> Share "{item.name}"</h3>
          <button className="share-btn-close" onClick={onClose}>
            <FaTimes />
          </button>
        </div>

        <div className="share-tabs">
          <button
            className={`share-tab ${activeTab === 'email' ? 'active' : ''}`}
            onClick={() => setActiveTab('email')}
          >
            <FaEnvelope /> Email Share
          </button>
          <button
            className={`share-tab ${activeTab === 'public' ? 'active' : ''}`}
            onClick={() => setActiveTab('public')}
          >
            <FaLink /> Public Link
          </button>
        </div>

        <div className="share-modal-body">
          {activeTab === 'email' && (
            <div className="share-email-section">
              <form onSubmit={handleEmailShare}>
                <div className="share-form-group">
                  <label>Add Users</label>

                  {/* Selected email chips */}
                  {selectedEmails.length > 0 && (
                    <div className="share-email-chips">
                      {selectedEmails.map(email => (
                        <span key={email} className="share-email-chip">
                          {email}
                          <button type="button" onClick={() => removeSelectedEmail(email)}>
                            <FaTimes />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Input with suggestions */}
                  <div className="share-email-input-wrapper" ref={suggestionsRef}>
                    <input
                      type="text"
                      value={emails}
                      onChange={e => handleEmailInputChange(e.target.value)}
                      onFocus={() => emails.length >= 2 && suggestions.length > 0 && setShowSuggestions(true)}
                      placeholder={selectedEmails.length > 0 ? "Add more users..." : "Type name or email to search..."}
                    />

                    {showSuggestions && suggestions.length > 0 && (
                      <div className="share-suggestions-dropdown">
                        {suggestions.map(user => (
                          <div
                            key={user.email}
                            className="share-suggestion-item"
                            onClick={() => selectSuggestion(user)}
                          >
                            <FaUser className="share-suggestion-icon" />
                            <div className="share-suggestion-info">
                              <span className="share-suggestion-name">{user.name}</span>
                              <span className="share-suggestion-email">{user.email}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <small>Type to search existing users</small>
                </div>

                <div className="share-form-group">
                  <label>Access Type</label>
                  <select value={accessType} onChange={e => setAccessType(e.target.value)}>
                    <option value="view">View Only</option>
                    <option value="download">View & Download</option>
                  </select>
                </div>

                <button type="submit" className="share-btn-primary" disabled={loading || (selectedEmails.length === 0 && !emails.trim())}>
                  {loading ? 'Sharing...' : `Share${selectedEmails.length > 0 ? ` (${selectedEmails.length})` : ''}`}
                </button>
              </form>

              {existingShares.length > 0 && (
                <div className="share-users-list">
                  <h4>Shared with</h4>
                  {existingShares.map((user, idx) => (
                    <div key={idx} className="share-user-item">
                      <div className="share-user-info">
                        <span className="share-user-email">{user.email}</span>
                        <span className="share-user-access">{user.accessType}</span>
                      </div>
                      <button
                        className="share-btn-remove"
                        onClick={() => handleRemoveUser(user.email, user.shareId)}
                        title="Remove"
                      >
                        <FaTimes />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'public' && (
            <div className="share-public-section">
              {publicShare ? (
                <div className="share-public-active">
                  <div className="share-public-status">
                    <FaLink className="share-link-icon" />
                    <span>Public link is active</span>
                  </div>
                  <div className="share-public-url">
                    <input type="text" value={getPublicUrl()} readOnly />
                    <button className="share-btn-copy" onClick={copyLink}>
                      {copied ? <FaCheck /> : <FaCopy />}
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                  <p className="share-public-info">Anyone with this link can access this {item.type}.</p>
                  <button className="share-btn-danger" onClick={handleRemovePublicLink}>
                    <FaTrash /> Remove Public Link
                  </button>
                </div>
              ) : (
                <div className="share-public-inactive">
                  <div className="share-public-empty">
                    <FaLink className="share-link-icon-large" />
                    <p>Create a public link that anyone can access without login.</p>
                  </div>
                  <button className="share-btn-primary" onClick={handleCreatePublicLink} disabled={loading}>
                    {loading ? 'Creating...' : 'Create Public Link'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </div>
  );
};

export default ShareModal;
