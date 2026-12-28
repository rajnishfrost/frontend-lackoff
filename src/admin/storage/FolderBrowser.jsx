import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FaFolder, FaArrowLeft, FaCheck, FaTimes, FaSpinner, FaPlus, FaTrash } from 'react-icons/fa';
import { useAuth } from './storageAuth';
import './FolderBrowser.css';

const FolderBrowser = ({ onSelect, onClose, initialPath }) => {
  const { API_URL, getAuthHeaders } = useAuth();
  const [currentPath, setCurrentPath] = useState(initialPath || '/');
  const [parentPath, setParentPath] = useState('/');
  const [isRoot, setIsRoot] = useState(false);
  const [folders, setFolders] = useState([]);
  const [writable, setWritable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [manualPath, setManualPath] = useState(initialPath || '/');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState({ show: false, path: '', name: '' });

  useEffect(() => {
    browsePath(currentPath);
  }, []);

  const browsePath = async (targetPath) => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`${API_URL}/admin/browse-folders`, {
        params: { path: targetPath },
        headers: getAuthHeaders()
      });
      const data = response.data;
      setCurrentPath(data.currentPath);
      setParentPath(data.parentPath);
      setIsRoot(data.isRoot);
      setFolders(data.folders);
      setWritable(data.writable);
      setManualPath(data.currentPath);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to browse folders');
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folderPath) => {
    browsePath(folderPath);
  };

  const handleGoBack = () => {
    if (!isRoot) {
      browsePath(parentPath);
    }
  };

  const handleSelect = () => {
    onSelect(currentPath);
    onClose();
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    setCreating(true);
    setError('');
    try {
      await axios.post(`${API_URL}/admin/create-folder`, {
        parentPath: currentPath,
        folderName: newFolderName.trim()
      }, {
        headers: getAuthHeaders()
      });
      setNewFolderName('');
      setShowNewFolder(false);
      browsePath(currentPath);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create folder');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteFolder = async () => {
    const folderPath = confirmDelete.path;
    setConfirmDelete({ show: false, path: '', name: '' });
    if (!folderPath) return;

    setError('');
    try {
      await axios.delete(`${API_URL}/admin/delete-folder`, {
        data: { folderPath },
        headers: getAuthHeaders()
      });
      browsePath(currentPath);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete folder');
    }
  };

  const handleManualGo = (e) => {
    e.preventDefault();
    if (manualPath.trim()) {
      browsePath(manualPath.trim());
    }
  };

  return (
    <div className="folder-browser-overlay" onClick={onClose}>
      <div className="folder-browser-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fb-header">
          <h3>Browse Server Folders</h3>
          <button className="fb-close" onClick={onClose}><FaTimes /></button>
        </div>

        <div className="fb-path-bar">
          <form onSubmit={handleManualGo} className="fb-manual-path">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="Enter path manually..."
            />
            <button type="submit">Go</button>
          </form>
        </div>

        <div className="fb-current-path">
          <span className="fb-path-label">Current:</span>
          <span className="fb-path-value">{currentPath}</span>
          {writable && <span className="fb-writable-badge">Writable</span>}
          {!writable && !loading && <span className="fb-readonly-badge">Read-only</span>}
          {writable && !showNewFolder && (
            <button className="fb-new-folder-btn" onClick={() => setShowNewFolder(true)}>
              <FaPlus /> New Folder
            </button>
          )}
        </div>

        {showNewFolder && (
          <div className="fb-new-folder-bar">
            <form onSubmit={handleCreateFolder} className="fb-new-folder-form">
              <FaFolder className="fb-icon fb-folder-icon" />
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                autoFocus
                disabled={creating}
              />
              <button type="submit" disabled={creating || !newFolderName.trim()}>
                {creating ? 'Creating...' : 'Create'}
              </button>
              <button type="button" className="fb-new-folder-cancel" onClick={() => { setShowNewFolder(false); setNewFolderName(''); }}>
                <FaTimes />
              </button>
            </form>
          </div>
        )}

        <div className="fb-folder-list">
          {loading && (
            <div className="fb-loading"><FaSpinner className="fb-spin" /> Loading...</div>
          )}

          {error && (
            <div className="fb-error">{error}</div>
          )}

          {!loading && !error && (
            <>
              {!isRoot && (
                <div className="fb-folder-item fb-go-back" onClick={handleGoBack}>
                  <FaArrowLeft className="fb-icon" />
                  <span>..</span>
                </div>
              )}

              {folders.length === 0 && !loading && (
                <div className="fb-empty">No subfolders found</div>
              )}

              {folders.map((folder) => (
                <div
                  key={folder.path}
                  className={`fb-folder-item ${!folder.writable ? 'fb-no-write' : ''}`}
                >
                  <div className="fb-folder-click" onClick={() => handleFolderClick(folder.path)}>
                    <FaFolder className="fb-icon fb-folder-icon" />
                    <span className="fb-folder-name">{folder.name}</span>
                    {!folder.writable && <span className="fb-lock">read-only</span>}
                  </div>
                  {folder.writable && (
                    <button
                      className="fb-delete-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete({ show: true, path: folder.path, name: folder.name });
                      }}
                      title="Delete folder"
                    >
                      <FaTrash />
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
        </div>

        <div className="fb-actions">
          <button className="fb-btn-cancel" onClick={onClose}>Cancel</button>
          <button
            className="fb-btn-select"
            onClick={handleSelect}
            disabled={!writable}
            title={!writable ? 'Selected folder must be writable' : ''}
          >
            <FaCheck /> Select This Folder
          </button>
        </div>

        {confirmDelete.show && (
          <div className="fb-confirm-overlay" onClick={() => setConfirmDelete({ show: false, path: '', name: '' })}>
            <div className="fb-confirm-dialog" onClick={(e) => e.stopPropagation()}>
              <h4>Delete Folder?</h4>
              <p>Are you sure you want to delete <strong>"{confirmDelete.name}"</strong> and all its contents? This cannot be undone.</p>
              <div className="fb-confirm-actions">
                <button className="fb-confirm-cancel" onClick={() => setConfirmDelete({ show: false, path: '', name: '' })}>
                  Cancel
                </button>
                <button className="fb-confirm-delete" onClick={handleDeleteFolder}>
                  <FaTrash /> Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FolderBrowser;
