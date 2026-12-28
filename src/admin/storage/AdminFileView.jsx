import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import InfiniteScroll from 'react-infinite-scroll-component';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { FaFolder, FaFile, FaImage, FaVideo, FaFilePdf, FaFileAlt, FaDownload, FaInfoCircle, FaArrowLeft, FaArrowRight, FaChevronDown, FaChevronUp, FaTimes, FaThLarge, FaList } from 'react-icons/fa';
import { useAuth, getLackoffToken } from './storageAuth';
import './AdminFileView.css';

// Hand the URL to the browser rather than fetching it: reading a download
// through axios holds the whole file in memory, twice, which large media
// does not survive.
const triggerBrowserDownload = (url) => {
  const link = document.createElement('a');
  link.href = url;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
};

const AdminFileView = ({ user, onBack }) => {
  const { API_URL, getAuthHeaders } = useAuth();

  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [folderPath, setFolderPath] = useState([]);
  const [loading, setLoading] = useState(false);

  // Infinite scroll
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  // Highest page already requested - guards against duplicate fetches.
  const pageInFlightRef = useRef(0);
  const scrollContainerRef = useRef(null);

  // File viewer
  const [viewingFile, setViewingFile] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);

  // Document viewers
  const [xlsxData, setXlsxData] = useState(null);
  const [docxHtml, setDocxHtml] = useState('');
  const [textContent, setTextContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);

  // File info modal
  const [showFileInfo, setShowFileInfo] = useState(false);
  const [fileInfo, setFileInfo] = useState(null);

  // Sorting and View mode
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [viewMode, setViewMode] = useState('grid');

  // Toolbar visibility (mobile)
  const [toolbarVisible, setToolbarVisible] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setToolbarVisible(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);


  const loadData = useCallback(async (page = 1) => {
    if (page === 1) setLoading(true);

    try {
      const [foldersRes, filesRes] = await Promise.all([
        page === 1 ? axios.get(`${API_URL}/admin/user-folders/${user._id}`, {
          params: { parent: currentFolder || '', sortBy, sortOrder },
          headers: getAuthHeaders()
        }) : { data: [] },
        // Sorting belongs on the server: re-sorting a page after it arrives
        // reshuffles everything already on screen when the next one lands.
        axios.get(`${API_URL}/admin/user-files/${user._id}`, {
          params: { folder: currentFolder || '', page, limit: 50, sortBy, sortOrder },
          headers: getAuthHeaders()
        })
      ]);

      if (page === 1) {
        setFolders(foldersRes.data);
        setFiles(filesRes.data.files);
      } else {
        setFiles((prev) => {
          const seen = new Set(prev.map((f) => f._id));
          return [...prev, ...filesRes.data.files.filter((f) => !seen.has(f._id))];
        });
      }

      if (filesRes.data.pagination) {
        setCurrentPage(filesRes.data.pagination.currentPage);
        setHasMore(filesRes.data.pagination.hasMore);
      }
    } catch (error) {
      console.error('Load data error:', error);
    }

    setLoading(false);
  }, [API_URL, currentFolder, user._id, sortBy, sortOrder]);

  const fetchMoreData = useCallback(() => {
    if (!hasMore) return;

    // The scroll component fires whenever its sentinel is visible, which can
    // be several times before a response lands.
    const nextPage = currentPage + 1;
    if (pageInFlightRef.current >= nextPage) return;

    pageInFlightRef.current = nextPage;
    loadData(nextPage);
  }, [currentPage, hasMore, loadData]);

  useEffect(() => {
    setCurrentPage(1);
    setHasMore(false);
    pageInFlightRef.current = 1;
    loadData(1);
  }, [currentFolder, sortBy, sortOrder, loadData]);

  // Keyboard navigation for galleries
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (!viewingFile) return;
      if (viewingFile.fileType === 'image') {
        if (e.key === 'ArrowRight') navigateImage('next');
        else if (e.key === 'ArrowLeft') navigateImage('prev');
        else if (e.key === 'Escape') setViewingFile(null);
      } else if (viewingFile.fileType === 'video') {
        if (e.key === 'ArrowRight') navigateVideo('next');
        else if (e.key === 'ArrowLeft') navigateVideo('prev');
        else if (e.key === 'Escape') setViewingFile(null);
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [viewingFile]);

  // Lock body scroll when viewers are open
  useEffect(() => {
    if (viewingFile) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [viewingFile]);

  // URL helper using admin endpoint
  // Compressed grid preview; never loads the original file
  const getThumbnailUrl = (fileId) => {
    const token = getLackoffToken();
    return `${API_URL}/files/thumbnail/${fileId}?token=${token}`;
  };

  const getPreviewUrl = (fileId) => {
    const token = getLackoffToken();
    return `${API_URL}/files/preview/${fileId}?token=${token}`;
  };

  const getFileViewUrl = (fileId) => {
    const token = getLackoffToken();
    return `${API_URL}/admin/view-file/${fileId}?token=${token}`;
  };

  const handleDownload = (fileId) => {
    const token = getLackoffToken();
    triggerBrowserDownload(`${API_URL}/admin/download-file/${fileId}?token=${token}`);
  };

  const handleViewFile = async (file) => {
    setImageLoading(true);
    setViewingFile(file);
    setFileLoading(true);
    setXlsxData(null);
    setDocxHtml('');
    setTextContent('');

    try {
      const ext = file.originalName.split('.').pop().toLowerCase();

      if (ext === 'xlsx' || ext === 'xls') {
        const response = await axios.get(getFileViewUrl(file._id), {
          responseType: 'arraybuffer'
        });
        const workbook = XLSX.read(response.data, { type: 'array' });
        setXlsxData(workbook);
      } else if (ext === 'docx') {
        const response = await axios.get(getFileViewUrl(file._id), {
          responseType: 'arraybuffer'
        });
        const result = await mammoth.convertToHtml({ arrayBuffer: response.data });
        setDocxHtml(result.value);
      } else if (file.fileType === 'text') {
        const response = await axios.get(getFileViewUrl(file._id), {
          responseType: 'text'
        });
        setTextContent(response.data);
      }
    } catch (error) {
      console.error('Error loading file:', error);
    } finally {
      setFileLoading(false);
    }
  };

  // Image gallery navigation
  const getImageFiles = () => files.filter(f => f.fileType === 'image');
  const getCurrentImageIndex = () => {
    if (!viewingFile || viewingFile.fileType !== 'image') return -1;
    return getImageFiles().findIndex(f => f._id === viewingFile._id);
  };
  const navigateImage = (direction) => {
    const imageFiles = getImageFiles();
    const currentIndex = getCurrentImageIndex();
    if (currentIndex === -1 || imageFiles.length === 0) return;
    const newIndex = direction === 'next'
      ? (currentIndex + 1) % imageFiles.length
      : (currentIndex - 1 + imageFiles.length) % imageFiles.length;
    setImageLoading(true);
    setViewingFile(imageFiles[newIndex]);
  };

  // Video gallery navigation
  const getVideoFiles = () => files.filter(f => f.fileType === 'video');
  const getCurrentVideoIndex = () => {
    if (!viewingFile || viewingFile.fileType !== 'video') return -1;
    return getVideoFiles().findIndex(f => f._id === viewingFile._id);
  };
  const navigateVideo = (direction) => {
    const videoFiles = getVideoFiles();
    const currentIndex = getCurrentVideoIndex();
    if (currentIndex === -1 || videoFiles.length === 0) return;
    const newIndex = direction === 'next'
      ? (currentIndex + 1) % videoFiles.length
      : (currentIndex - 1 + videoFiles.length) % videoFiles.length;
    setViewingFile(videoFiles[newIndex]);
  };

  const openFolder = (folder) => {
    setFolderPath(prev => [...prev, { id: folder._id, name: folder.name }]);
    setCurrentFolder(folder._id);
  };

  const navigateToFolder = (index) => {
    if (index === -1) {
      setCurrentFolder(null);
      setFolderPath([]);
    } else {
      const newPath = folderPath.slice(0, index + 1);
      setCurrentFolder(newPath[newPath.length - 1].id);
      setFolderPath(newPath);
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
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const showFileMetadata = (file) => {
    setFileInfo(file);
    setShowFileInfo(true);
  };

  const usedGB = (user.usedStorage / (1024 * 1024 * 1024)).toFixed(2);
  const quotaText = user.storageQuota != null ? `${user.storageQuota} GB` : 'Unlimited';

  return (
    <div className="afv-container">
      {/* Header */}
      <div className="afv-header">
        <button className="afv-back-btn" onClick={onBack}>
          <FaArrowLeft /> Back
        </button>
        <div className="afv-user-info">
          <h2>{user.name || user.email}'s Storage</h2>
          <span className="afv-storage-badge">{usedGB} GB / {quotaText}</span>
        </div>
      </div>

      {/* Breadcrumb - desktop */}
      <div className="afv-breadcrumb-desktop">
        <div className="breadcrumb">
          <span onClick={() => navigateToFolder(-1)} className="breadcrumb-item">Home</span>
          {folderPath.map((folder, index) => (
            <React.Fragment key={folder.id}>
              <span className="breadcrumb-separator">/</span>
              <span onClick={() => navigateToFolder(index)} className="breadcrumb-item">
                {folder.name}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Breadcrumb - mobile */}
      <div className="afv-breadcrumb-mobile">
        <div style={{ flex: 1 }}>
          <span onClick={() => navigateToFolder(-1)} className="breadcrumb-item">Home</span>
          {folderPath.map((folder, index) => (
            <React.Fragment key={folder.id}>
              <span className="breadcrumb-separator">/</span>
              <span onClick={() => navigateToFolder(index)} className="breadcrumb-item">
                {folder.name}
              </span>
            </React.Fragment>
          ))}
        </div>
        <button className="toolbar-toggle-mobile" onClick={() => setToolbarVisible(!toolbarVisible)}>
          {toolbarVisible ? <FaChevronUp /> : <FaChevronDown />}
        </button>
      </div>

      {/* Toolbar */}
      {toolbarVisible && (
        <div className="afv-toolbar">
          <div className="afv-view-toggle" role="group" aria-label="View">
            <button
              type="button"
              className={viewMode === 'grid' ? 'is-on' : ''}
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              title="Grid view"
            >
              <FaThLarge /> <span>Grid</span>
            </button>
            <button
              type="button"
              className={viewMode === 'list' ? 'is-on' : ''}
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              title="List view"
            >
              <FaList /> <span>List</span>
            </button>
          </div>
          <label className="afv-sort">
            <span>Sort by</span>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="name">Name</option>
              <option value="date">Date</option>
              <option value="size">Size</option>
            </select>
          </label>
        </div>
      )}

      {/* Content Area */}
      <div
        ref={scrollContainerRef}
        id="afvScrollableDiv"
        className="afv-content"
      >
        {loading && currentPage === 1 ? (
          <div className="loading-state">Loading...</div>
        ) : viewMode === 'grid' ? (
          <InfiniteScroll
            dataLength={files.length}
            next={fetchMoreData}
            hasMore={hasMore}
            loader={
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '30px', gap: '10px' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', border: '4px solid #2a2a2a', borderTop: '4px solid #ffffff', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                <span style={{ color: '#a3a3a3', fontSize: '16px' }}>Loading more files...</span>
              </div>
            }
            scrollableTarget="afvScrollableDiv"
          >
            <div className="items-grid">
              {folders.map((folder) => (
                <div key={folder._id} className="item folder-item" style={{ position: 'relative' }}>
                  <div
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    onClick={() => openFolder(folder)}
                  >
                    <div style={{ fontSize: '64px', color: '#f5f5f5' }}>
                      <FaFolder />
                    </div>
                  </div>
                  <div className="item-name folder-name" onClick={() => openFolder(folder)} title={folder.name}>
                    {folder.name}
                  </div>
                </div>
              ))}

              {files.map((file) => (
                <div key={file._id} className="item file-item" style={{ position: 'relative' }}>
                  {/* Info button */}
                  <button
                    className="file-info-btn"
                    onClick={() => showFileMetadata(file)}
                    style={{
                      position: 'absolute', top: '5px', left: '5px',
                      background: 'transparent', color: '#f5f5f5', border: 'none',
                      cursor: 'pointer', zIndex: 20, display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      fontSize: '20px', padding: '4px', transition: 'all 0.2s'
                    }}
                    title="File Info"
                  >
                    <FaInfoCircle />
                  </button>

                  {/* File preview */}
                  <div
                    style={{
                      width: '100%', paddingTop: '100%', position: 'relative',
                      overflow: 'hidden', borderRadius: '8px 8px 0 0',
                      background: '#1c1c1c', cursor: 'pointer'
                    }}
                    onClick={() => handleViewFile(file)}
                  >
                    {file.fileType === 'image' ? (
                      <img
                        src={getThumbnailUrl(file._id)}
                        alt={file.originalName}
                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : file.fileType === 'video' ? (
                      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#000' }}>
                        <img
                          src={getThumbnailUrl(file._id)}
                          alt={file.originalName}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <div style={{
                          position: 'absolute', top: '50%', left: '50%',
                          transform: 'translate(-50%, -50%)', color: 'white',
                          fontSize: '48px', opacity: '0.8'
                        }}>
                          <FaVideo />
                        </div>
                      </div>
                    ) : (
                      <div style={{
                        position: 'absolute', top: '50%', left: '50%',
                        transform: 'translate(-50%, -50%)', fontSize: '64px', color: '#f5f5f5'
                      }}>
                        {getFileIcon(file.fileType)}
                      </div>
                    )}
                  </div>
                  <div className="item-name" title={file.originalName}>{file.originalName}</div>
                </div>
              ))}

              {folders.length === 0 && files.length === 0 && (
                <div className="empty-state">
                  <p>No files or folders</p>
                </div>
              )}
            </div>
          </InfiniteScroll>
        ) : (
          <InfiniteScroll
            dataLength={files.length}
            next={fetchMoreData}
            hasMore={hasMore}
            loader={
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '30px', gap: '10px' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', border: '4px solid #2a2a2a', borderTop: '4px solid #ffffff', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                <span style={{ color: '#a3a3a3', fontSize: '16px' }}>Loading more files...</span>
              </div>
            }
            scrollableTarget="afvScrollableDiv"
          >
            <div className="items-list">
              <div className="list-header">
                <div className="list-col-name">Name</div>
                <div className="list-col-type">Type</div>
                <div className="list-col-size">Size</div>
                <div className="list-col-info">Info</div>
              </div>

              {folders.map((folder) => (
                <div key={folder._id} className="list-item">
                  <div className="list-col-name" onClick={() => openFolder(folder)} style={{ cursor: 'pointer' }}>
                    <FaFolder style={{ marginRight: '10px', color: '#f5f5f5', fontSize: '20px' }} />
                    {folder.name}
                  </div>
                  <div className="list-col-type">Folder</div>
                  <div className="list-col-size">-</div>
                  <div className="list-col-info"></div>
                </div>
              ))}

              {files.map((file) => (
                <div key={file._id} className="list-item">
                  <div className="list-col-name" onClick={() => handleViewFile(file)} style={{ cursor: 'pointer' }}>
                    {getFileIcon(file.fileType)}
                    <span style={{ marginLeft: '10px' }}>{file.originalName}</span>
                  </div>
                  <div className="list-col-type">{file.fileType.toUpperCase()}</div>
                  <div className="list-col-size">{formatFileSize(file.size)}</div>
                  <div className="list-col-info">
                    <button
                      onClick={() => showFileMetadata(file)}
                      style={{
                        background: 'transparent', border: 'none', cursor: 'pointer',
                        color: '#f5f5f5', fontSize: '18px', padding: '4px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                      title="File Info"
                    >
                      <FaInfoCircle />
                    </button>
                  </div>
                </div>
              ))}

              {folders.length === 0 && files.length === 0 && (
                <div className="empty-state">
                  <p>No files or folders</p>
                </div>
              )}
            </div>
          </InfiniteScroll>
        )}
      </div>

      {/* ===== IMAGE VIEWER ===== */}
      {viewingFile && viewingFile.fileType === 'image' && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.95)', zIndex: 2000,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
          onClick={() => setViewingFile(null)}
        >
          {/* File name */}
          <div style={{
            position: 'absolute', top: '20px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0, 0, 0, 0.6)', color: 'white', padding: '10px 20px',
            borderRadius: '20px', fontSize: '14px', maxWidth: '80%', textAlign: 'center',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', zIndex: 20
          }}>
            {viewingFile.originalName}
          </div>

          {/* Close button */}
          <button
            onClick={() => setViewingFile(null)}
            style={{
              position: 'absolute', top: '20px', right: '20px',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
              borderRadius: '50%', width: '40px', height: '40px', fontSize: '24px',
              cursor: 'pointer', zIndex: 30, display: 'flex',
              alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(255, 0, 0, 0.8)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
          >
            ×
          </button>

          {/* Download button */}
          <button
            onClick={(e) => { e.stopPropagation(); handleDownload(viewingFile._id, viewingFile.originalName); }}
            style={{
              position: 'absolute', top: '20px', right: '70px',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
              borderRadius: '50%', width: '40px', height: '40px', fontSize: '18px',
              cursor: 'pointer', zIndex: 30, display: 'flex',
              alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            title="Download"
          >
            <FaDownload />
          </button>

          {/* Previous button */}
          {getImageFiles().length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); navigateImage('prev'); }}
              style={{
                position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
                background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
                borderRadius: '50%', width: '50px', height: '50px', fontSize: '28px',
                cursor: 'pointer', zIndex: 10, display: 'flex',
                alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            >
              ‹
            </button>
          )}

          {/* Loading Spinner */}
          {imageLoading && (
            <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
              <div style={{
                width: '50px', height: '50px', border: '5px solid rgba(255, 255, 255, 0.3)',
                borderTop: '5px solid white', borderRadius: '50%', animation: 'spin 1s linear infinite'
              }}></div>
              <span style={{ color: 'white', fontSize: '16px' }}>Loading image...</span>
            </div>
          )}

          {/* Image */}
          <img
            key={viewingFile._id}
            src={getPreviewUrl(viewingFile._id)}
            onError={(e) => {
              // No downscaled copy - fall back to the original once
              if (e.target.dataset.fellBack !== 'true') {
                e.target.dataset.fellBack = 'true';
                e.target.src = getFileViewUrl(viewingFile._id);
              }
            }}
            alt={viewingFile.originalName}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '95%',
              maxHeight: window.innerWidth <= 768 ? '90vh' : '95%',
              width: 'auto', height: 'auto', objectFit: 'contain',
              display: imageLoading ? 'none' : 'block'
            }}
            onLoad={() => setImageLoading(false)}
            onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; setImageLoading(false); }}
            loading="eager"
          />

          {/* Next button */}
          {getImageFiles().length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); navigateImage('next'); }}
              style={{
                position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
                borderRadius: '50%', width: '50px', height: '50px', fontSize: '28px',
                cursor: 'pointer', zIndex: 10, display: 'flex',
                alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            >
              ›
            </button>
          )}

          {/* Image counter */}
          {getImageFiles().length > 1 && (
            <div style={{
              position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', padding: '8px 16px',
              borderRadius: '20px', fontSize: '14px', zIndex: 20
            }}>
              {getCurrentImageIndex() + 1} / {getImageFiles().length}
            </div>
          )}
        </div>
      )}

      {/* ===== VIDEO VIEWER ===== */}
      {viewingFile && viewingFile.fileType === 'video' && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            backgroundColor: 'rgba(0, 0, 0, 0.95)', zIndex: 2000,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
          onClick={() => setViewingFile(null)}
        >
          {/* File name */}
          <div style={{
            position: 'absolute', top: '20px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0, 0, 0, 0.6)', color: 'white', padding: '10px 20px',
            borderRadius: '20px', fontSize: '14px', maxWidth: '80%', textAlign: 'center',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', zIndex: 20
          }}>
            {viewingFile.originalName}
          </div>

          {/* Close button */}
          <button
            onClick={() => setViewingFile(null)}
            style={{
              position: 'absolute', top: '20px', right: '20px',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
              borderRadius: '50%', width: '40px', height: '40px', fontSize: '24px',
              cursor: 'pointer', zIndex: 30, display: 'flex',
              alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(255, 0, 0, 0.8)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
          >
            ×
          </button>

          {/* Download button */}
          <button
            onClick={(e) => { e.stopPropagation(); handleDownload(viewingFile._id, viewingFile.originalName); }}
            style={{
              position: 'absolute', top: '20px', right: '70px',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
              borderRadius: '50%', width: '40px', height: '40px', fontSize: '18px',
              cursor: 'pointer', zIndex: 30, display: 'flex',
              alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            title="Download"
          >
            <FaDownload />
          </button>

          {/* Previous button */}
          {getVideoFiles().length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); navigateVideo('prev'); }}
              style={{
                position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
                background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
                borderRadius: '50%', width: '50px', height: '50px', fontSize: '28px',
                cursor: 'pointer', zIndex: 10, display: 'flex',
                alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            >
              ‹
            </button>
          )}

          {/* Video */}
          <video
            key={viewingFile._id}
            controls
            controlsList="nodownload"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '95%',
              maxHeight: window.innerWidth <= 768 ? '90vh' : '95%',
              width: 'auto', height: 'auto', objectFit: 'contain',
              backgroundColor: '#000'
            }}
            preload="metadata"
            src={getFileViewUrl(viewingFile._id)}
          >
            Your browser does not support the video tag.
          </video>

          {/* Next button */}
          {getVideoFiles().length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); navigateVideo('next'); }}
              style={{
                position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                background: 'rgba(0, 0, 0, 0.6)', color: 'white', border: 'none',
                borderRadius: '50%', width: '50px', height: '50px', fontSize: '28px',
                cursor: 'pointer', zIndex: 10, display: 'flex',
                alignItems: 'center', justifyContent: 'center', transition: 'background 0.3s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.8)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(0, 0, 0, 0.6)'}
            >
              ›
            </button>
          )}

          {/* Video counter */}
          {getVideoFiles().length > 1 && (
            <div style={{
              position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(0, 0, 0, 0.6)', color: 'white', padding: '8px 16px',
              borderRadius: '20px', fontSize: '14px', zIndex: 20
            }}>
              {getCurrentVideoIndex() + 1} / {getVideoFiles().length}
            </div>
          )}
        </div>
      )}

      {/* ===== DOCUMENT VIEWER (PDF, XLSX, DOCX, Text, Audio, Other) ===== */}
      {viewingFile && viewingFile.fileType !== 'image' && viewingFile.fileType !== 'video' && (
        <div className="modal-overlay" onClick={() => setViewingFile(null)}>
          <div className="modal modal-large" onClick={(e) => e.stopPropagation()}>
            <h2>{viewingFile.originalName}</h2>
            <div className="file-viewer">

              {/* PDF preview */}
              {viewingFile.fileType === 'pdf' && (
                <iframe
                  src={getFileViewUrl(viewingFile._id)}
                  title={viewingFile.originalName}
                  style={{ width: '100%', height: '70vh', border: 'none' }}
                ></iframe>
              )}

              {/* XLSX Viewer */}
              {(viewingFile.originalName.endsWith('.xlsx') || viewingFile.originalName.endsWith('.xls')) && (
                fileLoading ? (
                  <div style={{ height: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
                    <div style={{ width: '50px', height: '50px', border: '5px solid #f3f3f3', borderTop: '5px solid #000000', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                    <p style={{ color: '#a3a3a3', fontSize: '16px' }}>Loading Excel file...</p>
                  </div>
                ) : xlsxData ? (
                  <div style={{ height: '70vh', overflowY: 'auto', padding: '20px' }}>
                    {xlsxData.SheetNames.map((sheetName, index) => {
                      const worksheet = xlsxData.Sheets[sheetName];
                      const htmlTable = XLSX.utils.sheet_to_html(worksheet);
                      return (
                        <div key={index} style={{ marginBottom: '30px' }}>
                          <h3 style={{ marginBottom: '15px', color: '#e5e5e5', borderBottom: '2px solid #ffffff', paddingBottom: '10px' }}>
                            {sheetName}
                          </h3>
                          <div dangerouslySetInnerHTML={{ __html: htmlTable }} style={{ overflowX: 'auto' }} />
                        </div>
                      );
                    })}
                  </div>
                ) : null
              )}

              {/* DOCX Viewer */}
              {viewingFile.originalName.endsWith('.docx') && docxHtml && (
                <div
                  style={{ height: '70vh', overflowY: 'auto', padding: '30px', backgroundColor: '#141414', border: '1px solid #2a2a2a' }}
                  dangerouslySetInnerHTML={{ __html: docxHtml }}
                />
              )}

              {/* Text Viewer */}
              {viewingFile.fileType === 'text' && (
                <div style={{ height: '70vh', display: 'flex', flexDirection: 'column' }}>
                  <pre
                    style={{
                      flex: 1, width: '100%', padding: '15px', fontFamily: 'monospace',
                      fontSize: '14px', border: '1px solid #2a2a2a', borderRadius: '4px',
                      overflow: 'auto', backgroundColor: '#1c1c1c',
                      whiteSpace: 'pre-wrap', wordWrap: 'break-word', margin: 0
                    }}
                  >
                    {textContent}
                  </pre>
                </div>
              )}

              {/* Audio preview */}
              {viewingFile.mimeType && viewingFile.mimeType.startsWith('audio/') && (
                <div style={{ padding: '40px', textAlign: 'center' }}>
                  <audio controls style={{ width: '100%', maxWidth: '500px' }} preload="metadata">
                    <source src={getFileViewUrl(viewingFile._id)} type={viewingFile.mimeType} />
                    Your browser does not support the audio tag.
                  </audio>
                  <p style={{ marginTop: '20px', color: '#a3a3a3' }}>{viewingFile.originalName}</p>
                </div>
              )}

              {/* No preview */}
              {(!['image', 'video', 'pdf', 'text'].includes(viewingFile.fileType) &&
               (!viewingFile.mimeType || !viewingFile.mimeType.startsWith('audio/'))) ||
               (viewingFile.fileType === 'document' &&
                !viewingFile.originalName.endsWith('.xlsx') &&
                !viewingFile.originalName.endsWith('.xls') &&
                !viewingFile.originalName.endsWith('.docx') &&
                !docxHtml && !xlsxData) ? (
                <div className="no-preview">
                  <p style={{ fontSize: '18px', color: '#a3a3a3', marginBottom: '10px' }}>
                    Preview not available for this file type
                  </p>
                  <p style={{ fontSize: '14px', color: '#7a7a7a', marginBottom: '20px' }}>
                    File type: {viewingFile.mimeType || 'Unknown'}
                  </p>
                  <button
                    onClick={() => handleDownload(viewingFile._id, viewingFile.originalName)}
                    style={{
                      padding: '12px 24px', background: '#ffffff', color: '#000000',
                      border: 'none', borderRadius: '6px', cursor: 'pointer',
                      fontSize: '15px', fontWeight: '600'
                    }}
                  >
                    Download File
                  </button>
                </div>
              ) : null}
            </div>
            <div className="modal-actions">
              <button onClick={() => setViewingFile(null)} className="btn-cancel">Close</button>
              <button
                onClick={() => handleDownload(viewingFile._id, viewingFile.originalName)}
                style={{
                  padding: '10px 20px', background: '#ffffff', color: '#000000',
                  border: 'none', borderRadius: '6px', cursor: 'pointer',
                  fontSize: '15px', fontWeight: '600'
                }}
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== FILE INFO MODAL ===== */}
      {showFileInfo && fileInfo && (
        <div className="modal-overlay" onClick={() => setShowFileInfo(false)}>
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}
          >
            <h2 style={{ marginBottom: '20px', color: '#e5e5e5' }}>File Information</h2>

            {/* Basic Info */}
            <div style={{ marginBottom: '25px' }}>
              <h3 style={{ fontSize: '16px', color: '#f5f5f5', marginBottom: '12px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
                Basic Info
              </h3>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <strong style={{ minWidth: '120px' }}>Name:</strong>
                <span style={{ color: '#a3a3a3', marginLeft: '10px', wordBreak: 'break-all', textAlign: 'right', flex: 1 }}>
                  {fileInfo.originalName}
                </span>
              </div>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ minWidth: '120px' }}>Type:</strong>
                <span style={{ color: '#a3a3a3' }}>{fileInfo.fileType.toUpperCase()}</span>
              </div>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ minWidth: '120px' }}>Size:</strong>
                <span style={{ color: '#a3a3a3' }}>{formatFileSize(fileInfo.size)}</span>
              </div>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ minWidth: '120px' }}>MIME Type:</strong>
                <span style={{ color: '#a3a3a3' }}>{fileInfo.mimeType}</span>
              </div>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ minWidth: '120px' }}>Uploaded:</strong>
                <span style={{ color: '#a3a3a3' }}>{formatDate(fileInfo.createdAt)}</span>
              </div>
              <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                <strong style={{ minWidth: '120px' }}>Modified:</strong>
                <span style={{ color: '#a3a3a3' }}>{formatDate(fileInfo.updatedAt)}</span>
              </div>
            </div>

            {/* Image Dimensions */}
            {fileInfo.metadata?.dimensions && (fileInfo.metadata.dimensions.width || fileInfo.metadata.dimensions.height) && (
              <div style={{ marginBottom: '25px' }}>
                <h3 style={{ fontSize: '16px', color: '#f5f5f5', marginBottom: '12px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
                  Dimensions
                </h3>
                <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                  <strong style={{ minWidth: '120px' }}>Resolution:</strong>
                  <span style={{ color: '#a3a3a3' }}>
                    {fileInfo.metadata.dimensions.width} × {fileInfo.metadata.dimensions.height} pixels
                  </span>
                </div>
              </div>
            )}

            {/* Camera/EXIF Info */}
            {fileInfo.metadata?.exif && Object.keys(fileInfo.metadata.exif).length > 0 && (
              <div style={{ marginBottom: '25px' }}>
                <h3 style={{ fontSize: '16px', color: '#f5f5f5', marginBottom: '12px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
                  Camera Info
                </h3>
                {fileInfo.metadata.exif.make && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Camera Make:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.exif.make}</span>
                  </div>
                )}
                {fileInfo.metadata.exif.model && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Camera Model:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.exif.model}</span>
                  </div>
                )}
                {fileInfo.metadata.exif.dateTimeOriginal && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Photo Taken:</strong>
                    <span style={{ color: '#a3a3a3' }}>{formatDate(fileInfo.metadata.exif.dateTimeOriginal)}</span>
                  </div>
                )}
                {fileInfo.metadata.exif.exposureTime && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Shutter Speed:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.exif.exposureTime}s</span>
                  </div>
                )}
                {fileInfo.metadata.exif.fNumber && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Aperture:</strong>
                    <span style={{ color: '#a3a3a3' }}>f/{fileInfo.metadata.exif.fNumber}</span>
                  </div>
                )}
                {fileInfo.metadata.exif.iso && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>ISO:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.exif.iso}</span>
                  </div>
                )}
                {fileInfo.metadata.exif.focalLength && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Focal Length:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.exif.focalLength}mm</span>
                  </div>
                )}
              </div>
            )}

            {/* GPS Location */}
            {fileInfo.metadata?.gps && (fileInfo.metadata.gps.latitude || fileInfo.metadata.gps.longitude) && (
              <div style={{ marginBottom: '25px' }}>
                <h3 style={{ fontSize: '16px', color: '#f5f5f5', marginBottom: '12px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
                  Location
                </h3>
                <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                  <strong style={{ minWidth: '120px' }}>Latitude:</strong>
                  <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.gps.latitude}° {fileInfo.metadata.gps.latitudeRef || 'N'}</span>
                </div>
                <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                  <strong style={{ minWidth: '120px' }}>Longitude:</strong>
                  <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.gps.longitude}° {fileInfo.metadata.gps.longitudeRef || 'E'}</span>
                </div>
                {fileInfo.metadata.gps.altitude && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ minWidth: '120px' }}>Altitude:</strong>
                    <span style={{ color: '#a3a3a3' }}>{fileInfo.metadata.gps.altitude}m</span>
                  </div>
                )}
                <div style={{ marginTop: '15px' }}>
                  <a
                    href={`https://www.google.com/maps?q=${fileInfo.metadata.gps.latitude},${fileInfo.metadata.gps.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-block', padding: '10px 20px', background: '#4285f4',
                      color: 'white', borderRadius: '6px', textDecoration: 'none',
                      fontSize: '14px', fontWeight: '500'
                    }}
                  >
                    View on Google Maps
                  </a>
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button onClick={() => setShowFileInfo(false)} className="btn-primary">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFileView;
