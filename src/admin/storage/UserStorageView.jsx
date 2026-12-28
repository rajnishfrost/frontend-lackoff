import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FaFolder, FaImage, FaVideo, FaFilePdf, FaFileAlt, FaFile, FaTimes, FaArrowLeft, FaThLarge, FaList } from 'react-icons/fa';
import { useAuth, getLackoffToken } from './storageAuth';
import './UserStorageView.css';

const UserStorageView = ({ user, onClose }) => {
  const { API_URL, getAuthHeaders } = useAuth();
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [folderPath, setFolderPath] = useState([]);
  const [viewMode, setViewMode] = useState('grid');
  const [hasMore, setHasMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    loadData();
  }, [currentFolder]);

  const loadData = async (page = 1) => {
    setLoading(page === 1);
    try {
      const [foldersRes, filesRes] = await Promise.all([
        axios.get(`${API_URL}/admin/user-folders/${user._id}`, {
          params: { parent: currentFolder || '' },
          headers: getAuthHeaders()
        }),
        axios.get(`${API_URL}/admin/user-files/${user._id}`, {
          params: { folder: currentFolder || '', page, limit: 50 },
          headers: getAuthHeaders()
        })
      ]);

      if (page === 1) {
        setFolders(foldersRes.data);
        setFiles(filesRes.data.files);
      } else {
        setFiles(prev => [...prev, ...filesRes.data.files]);
      }
      setHasMore(filesRes.data.pagination.hasMore);
      setCurrentPage(page);
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openFolder = (folder) => {
    setFolderPath(prev => [...prev, { id: folder._id, name: folder.name }]);
    setCurrentFolder(folder._id);
  };

  const navigateToFolder = (index) => {
    if (index === -1) {
      setFolderPath([]);
      setCurrentFolder(null);
    } else {
      const newPath = folderPath.slice(0, index + 1);
      setFolderPath(newPath);
      setCurrentFolder(newPath[newPath.length - 1].id);
    }
  };

  const loadMore = () => {
    if (hasMore) {
      loadData(currentPage + 1);
    }
  };

  const getFileIcon = (fileType) => {
    switch (fileType) {
      case 'image': return <FaImage />;
      case 'video': return <FaVideo />;
      case 'pdf': return <FaFilePdf />;
      case 'text':
      case 'document': return <FaFileAlt />;
      default: return <FaFile />;
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getFileViewUrl = (fileId) => {
    const token = getLackoffToken();
    return `${API_URL}/files/view/${fileId}?token=${token}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  const usedGB = (user.usedStorage / (1024 * 1024 * 1024)).toFixed(2);
  const quotaText = user.storageQuota != null ? `${user.storageQuota} GB` : 'Unlimited';

  return (
    <div className="usv-overlay" onClick={onClose}>
      <div className="usv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="usv-header">
          <div className="usv-header-info">
            <h3>{user.name || user.email}'s Storage</h3>
            <span className="usv-storage-info">{usedGB} GB / {quotaText} used</span>
          </div>
          <div className="usv-header-actions">
            <div className="usv-view-toggle">
              <button className={viewMode === 'grid' ? 'active' : ''} onClick={() => setViewMode('grid')}><FaThLarge /></button>
              <button className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}><FaList /></button>
            </div>
            <button className="usv-close" onClick={onClose}><FaTimes /></button>
          </div>
        </div>

        <div className="usv-breadcrumb">
          <span className="usv-breadcrumb-item" onClick={() => navigateToFolder(-1)}>Home</span>
          {folderPath.map((f, index) => (
            <React.Fragment key={f.id}>
              <span className="usv-breadcrumb-sep">/</span>
              <span className="usv-breadcrumb-item" onClick={() => navigateToFolder(index)}>{f.name}</span>
            </React.Fragment>
          ))}
        </div>

        <div className="usv-content">
          {loading ? (
            <div className="usv-loading">Loading...</div>
          ) : viewMode === 'grid' ? (
            <div className="usv-grid">
              {folders.map(folder => (
                <div key={folder._id} className="usv-grid-item usv-folder" onClick={() => openFolder(folder)}>
                  <div className="usv-grid-icon"><FaFolder /></div>
                  <div className="usv-grid-name" title={folder.name}>{folder.name}</div>
                </div>
              ))}
              {files.map(file => (
                <div key={file._id} className="usv-grid-item usv-file">
                  <div className="usv-grid-preview">
                    {file.fileType === 'image' ? (
                      <img src={getFileViewUrl(file._id)} alt={file.originalName} loading="lazy" />
                    ) : file.fileType === 'video' ? (
                      <div className="usv-video-thumb">
                        <video src={getFileViewUrl(file._id)} preload="metadata" />
                        <FaVideo className="usv-video-icon" />
                      </div>
                    ) : (
                      <div className="usv-file-icon">{getFileIcon(file.fileType)}</div>
                    )}
                  </div>
                  <div className="usv-grid-name" title={file.originalName}>{file.originalName}</div>
                  <div className="usv-grid-size">{formatFileSize(file.size)}</div>
                </div>
              ))}
              {folders.length === 0 && files.length === 0 && (
                <div className="usv-empty">No files or folders</div>
              )}
            </div>
          ) : (
            <div className="usv-list">
              <div className="usv-list-header">
                <div className="usv-list-col-name">Name</div>
                <div className="usv-list-col-type">Type</div>
                <div className="usv-list-col-size">Size</div>
                <div className="usv-list-col-date">Date</div>
              </div>
              {folders.map(folder => (
                <div key={folder._id} className="usv-list-item usv-list-folder" onClick={() => openFolder(folder)}>
                  <div className="usv-list-col-name"><FaFolder className="usv-list-icon usv-folder-color" /> {folder.name}</div>
                  <div className="usv-list-col-type">Folder</div>
                  <div className="usv-list-col-size">-</div>
                  <div className="usv-list-col-date">{formatDate(folder.createdAt)}</div>
                </div>
              ))}
              {files.map(file => (
                <div key={file._id} className="usv-list-item">
                  <div className="usv-list-col-name"><span className="usv-list-icon">{getFileIcon(file.fileType)}</span> {file.originalName}</div>
                  <div className="usv-list-col-type">{file.fileType}</div>
                  <div className="usv-list-col-size">{formatFileSize(file.size)}</div>
                  <div className="usv-list-col-date">{formatDate(file.createdAt)}</div>
                </div>
              ))}
              {folders.length === 0 && files.length === 0 && (
                <div className="usv-empty">No files or folders</div>
              )}
            </div>
          )}

          {hasMore && (
            <div className="usv-load-more">
              <button onClick={loadMore}>Load More</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserStorageView;
