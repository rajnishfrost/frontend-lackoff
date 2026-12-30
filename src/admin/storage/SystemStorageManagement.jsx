import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  FaFolder, FaFile, FaArrowLeft, FaHome, FaTrash, FaEye, FaDownload,
  FaFilePdf, FaFileImage, FaFileVideo, FaFileAudio, FaFileCode,
  FaFileArchive, FaFileExcel, FaFileWord, FaFileCsv,
  FaHdd, FaSpinner, FaTimes, FaChevronRight, FaChevronLeft,
  FaThLarge, FaList, FaSortAmountDown, FaSortAmountUp,
  FaInfoCircle, FaFilter, FaShareAlt
} from 'react-icons/fa';
import ShareModal from './ShareModal';
import { useAuth, getLackoffToken } from './storageAuth';
import Toast from './Toast';
import ConfirmDialog from './ConfirmDialog';
import './SystemStorageManagement.css';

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

const ITEMS_PER_PAGE = 30;

// Loads the next page when it scrolls into view - whichever element is the one
// scrolling (the admin page scrolls the window, not this list) - with a button
// as a fallback.
function LoadMore({ hasMore, onMore, remaining }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore) return undefined;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && onMore(), { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, onMore]);
  if (!hasMore) return null;
  return (
    <div ref={ref} className="ss-loading-more">
      <button type="button" className="ss-load-more-btn" onClick={onMore}>
        Show {Math.min(ITEMS_PER_PAGE, remaining)} more · {remaining} left
      </button>
    </div>
  );
}

const formatFileSize = (bytes) => {
  if (bytes === null || bytes === undefined) return '-';
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

const getFileIcon = (name, isDirectory) => {
  if (isDirectory) return <FaFolder className="ss-icon ss-icon-folder" />;

  const ext = name.split('.').pop().toLowerCase();
  const iconMap = {
    pdf: <FaFilePdf className="ss-icon ss-icon-pdf" />,
    jpg: <FaFileImage className="ss-icon ss-icon-image" />,
    jpeg: <FaFileImage className="ss-icon ss-icon-image" />,
    png: <FaFileImage className="ss-icon ss-icon-image" />,
    gif: <FaFileImage className="ss-icon ss-icon-image" />,
    webp: <FaFileImage className="ss-icon ss-icon-image" />,
    svg: <FaFileImage className="ss-icon ss-icon-image" />,
    mp4: <FaFileVideo className="ss-icon ss-icon-video" />,
    mov: <FaFileVideo className="ss-icon ss-icon-video" />,
    webm: <FaFileVideo className="ss-icon ss-icon-video" />,
    mp3: <FaFileAudio className="ss-icon ss-icon-audio" />,
    wav: <FaFileAudio className="ss-icon ss-icon-audio" />,
    m4a: <FaFileAudio className="ss-icon ss-icon-audio" />,
    ogg: <FaFileAudio className="ss-icon ss-icon-audio" />,
    js: <FaFileCode className="ss-icon ss-icon-code" />,
    ts: <FaFileCode className="ss-icon ss-icon-code" />,
    jsx: <FaFileCode className="ss-icon ss-icon-code" />,
    tsx: <FaFileCode className="ss-icon ss-icon-code" />,
    py: <FaFileCode className="ss-icon ss-icon-code" />,
    html: <FaFileCode className="ss-icon ss-icon-code" />,
    css: <FaFileCode className="ss-icon ss-icon-code" />,
    json: <FaFileCode className="ss-icon ss-icon-code" />,
    zip: <FaFileArchive className="ss-icon ss-icon-archive" />,
    tar: <FaFileArchive className="ss-icon ss-icon-archive" />,
    gz: <FaFileArchive className="ss-icon ss-icon-archive" />,
    rar: <FaFileArchive className="ss-icon ss-icon-archive" />,
    xlsx: <FaFileExcel className="ss-icon ss-icon-excel" />,
    xls: <FaFileExcel className="ss-icon ss-icon-excel" />,
    doc: <FaFileWord className="ss-icon ss-icon-word" />,
    docx: <FaFileWord className="ss-icon ss-icon-word" />,
    csv: <FaFileCsv className="ss-icon ss-icon-csv" />
  };

  return iconMap[ext] || <FaFile className="ss-icon ss-icon-file" />;
};

const getFileType = (name) => {
  const ext = name.split('.').pop().toLowerCase();
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'heic', 'heif'];
  const videoExts = ['mp4', 'webm', 'mov'];
  const audioExts = ['mp3', 'wav', 'ogg', 'm4a'];
  if (imageExts.includes(ext)) return 'image';
  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  if (ext === 'pdf') return 'pdf';
  return 'other';
};

const isPreviewable = (name) => {
  const ext = name.split('.').pop().toLowerCase();
  const previewableExts = [
    'pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg',
    'mp4', 'webm', 'mov',
    'mp3', 'wav', 'ogg', 'm4a',
    'txt', 'log', 'json', 'js', 'ts', 'jsx', 'tsx', 'py', 'html', 'css', 'csv', 'xml'
  ];
  return previewableExts.includes(ext);
};

const getMimeType = (name) => {
  const ext = name.split('.').pop().toLowerCase();
  const mimeMap = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', svg: 'image/svg+xml',
    mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
    txt: 'text/plain', log: 'text/plain', csv: 'text/csv',
    html: 'text/html', css: 'text/css',
    js: 'text/plain', ts: 'text/plain', jsx: 'text/plain', tsx: 'text/plain',
    py: 'text/plain', json: 'application/json', xml: 'application/xml'
  };
  return mimeMap[ext] || 'application/octet-stream';
};

const SystemStorageManagement = () => {
  const { API_URL, getAuthHeaders } = useAuth();
  const [currentPath, setCurrentPath] = useState('/');
  const [items, setItems] = useState([]);
  const [parentPath, setParentPath] = useState(null);
  const [loading, setLoading] = useState(true);
  const [diskInfo, setDiskInfo] = useState(null);
  const [drives, setDrives] = useState([]);
  const [combinedDisk, setCombinedDisk] = useState(null);
  const [selectedDrive, setSelectedDrive] = useState('all');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [confirmDialog, setConfirmDialog] = useState({ show: false, title: '', message: '', onConfirm: null });
  const [previewFile, setPreviewFile] = useState(null);
  const [textContent, setTextContent] = useState('');
  const [imageLoading, setImageLoading] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  // View mode
  const [viewMode, setViewMode] = useState('list');

  // Filter by file type
  const [filterType, setFilterType] = useState('all');

  // File info modal
  const [fileInfoItem, setFileInfoItem] = useState(null);

  // Share state
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareItem, setShareItem] = useState(null);

  // Pagination (client-side infinite scroll)
  const [displayCount, setDisplayCount] = useState(ITEMS_PER_PAGE);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3500);
  };

  const getViewUrl = (filePath) => {
    const token = getLackoffToken();
    return `${API_URL}/system-storage/view?path=${encodeURIComponent(filePath)}&token=${token}`;
  };
  // Small WebP copies for tiles and the photo viewer: a 4K original is several
  // MB (HEIC does not even display in browsers). GIF/SVG keep the original.
  const getThumbUrl = (filePath) =>
    `${API_URL}/system-storage/thumb?path=${encodeURIComponent(filePath)}&token=${getLackoffToken()}`;
  const getImageUrl = (filePath) =>
    /\.(gif|svg)$/i.test(filePath)
      ? getViewUrl(filePath)
      : `${API_URL}/system-storage/preview?path=${encodeURIComponent(filePath)}&token=${getLackoffToken()}`;

  const fetchDrives = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/system-storage/drives`, {
        headers: getAuthHeaders()
      });
      setDrives(response.data.drives || []);
      setCombinedDisk(response.data.combined);
      setDiskInfo(response.data.combined);
    } catch (error) {
      console.error('Failed to fetch drives:', error);
    }
  }, [API_URL, getAuthHeaders]);

  const handleDriveChange = (value) => {
    setSelectedDrive(value);
    if (value === 'all') {
      setDiskInfo(combinedDisk);
      browsePath('/');
    } else {
      const drive = drives.find(d => d.mountPoint === value);
      if (drive) {
        setDiskInfo({ size: drive.size, used: drive.used, free: drive.free });
        browsePath(drive.mountPoint);
      }
    }
  };

  const browsePath = useCallback(async (targetPath) => {
    setLoading(true);
    setDisplayCount(ITEMS_PER_PAGE);
    try {
      const response = await axios.get(
        `${API_URL}/system-storage/browse?path=${encodeURIComponent(targetPath)}`,
        { headers: getAuthHeaders() }
      );
      setCurrentPath(response.data.currentPath);
      setParentPath(response.data.parentPath);
      setItems(response.data.items);
    } catch (error) {
      showToast(error.response?.data?.error || 'Failed to browse directory', 'error');
    } finally {
      setLoading(false);
    }
  }, [API_URL, getAuthHeaders]);

  useEffect(() => {
    fetchDrives();
    browsePath(currentPath);
  }, []);

  // Keyboard navigation for preview
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (!previewFile) return;
      const type = getFileType(previewFile.name);
      if (type === 'image' || type === 'video' || type === 'audio') {
        if (e.key === 'ArrowRight') navigatePreview('next');
        else if (e.key === 'ArrowLeft') navigatePreview('prev');
        else if (e.key === 'Escape') closePreview();
      } else if (e.key === 'Escape') {
        closePreview();
      }
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [previewFile, items]);

  const navigateTo = (targetPath) => {
    browsePath(targetPath);
  };

  const goBack = () => {
    if (parentPath && parentPath !== currentPath) {
      browsePath(parentPath);
    }
  };

  const goHome = () => {
    browsePath('/');
  };

  // Get file kind from extension for filtering
  const getFileKind = (name) => {
    const ext = name.split('.').pop().toLowerCase();
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico', 'tiff', 'heic'];
    const videoExts = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv'];
    const audioExts = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma'];
    const docExts = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'rtf'];
    const codeExts = ['js', 'ts', 'jsx', 'tsx', 'py', 'html', 'css', 'json', 'xml', 'java', 'c', 'cpp', 'go', 'rs', 'php', 'rb', 'sh'];
    const archiveExts = ['zip', 'tar', 'gz', 'rar', '7z', 'bz2'];
    if (imageExts.includes(ext)) return 'image';
    if (videoExts.includes(ext)) return 'video';
    if (audioExts.includes(ext)) return 'audio';
    if (docExts.includes(ext)) return 'document';
    if (codeExts.includes(ext)) return 'code';
    if (archiveExts.includes(ext)) return 'archive';
    return 'other';
  };

  // Sorting
  const getSortedItems = () => {
    let dirs = items.filter(i => i.isDirectory);
    let files = items.filter(i => !i.isDirectory);

    // Apply file type filter
    if (filterType !== 'all') {
      dirs = []; // Hide folders when filtering
      files = files.filter(f => getFileKind(f.name) === filterType);
    }

    const sortFn = (a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'size':
          comparison = (a.size || 0) - (b.size || 0);
          break;
        case 'date':
          comparison = new Date(a.modified || 0) - new Date(b.modified || 0);
          break;
        default:
          comparison = 0;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    };

    dirs.sort(sortFn);
    files.sort(sortFn);
    return [...dirs, ...files];
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setDisplayCount(ITEMS_PER_PAGE);
  };

  // Infinite scroll - load more items
  const loadMore = useCallback(() => {
    setDisplayCount(prev => prev + ITEMS_PER_PAGE);
  }, []);

  // Preview navigation helpers
  const getPreviewableFiles = (type) => {
    return items.filter(i => !i.isDirectory && !i.error && getFileType(i.name) === type);
  };

  const getCurrentPreviewIndex = () => {
    if (!previewFile) return -1;
    const type = getFileType(previewFile.name);
    const list = getPreviewableFiles(type);
    return list.findIndex(f => f.path === previewFile.path);
  };

  const navigatePreview = (direction) => {
    if (!previewFile) return;
    const type = getFileType(previewFile.name);
    const list = getPreviewableFiles(type);
    const currentIndex = getCurrentPreviewIndex();
    if (currentIndex === -1 || list.length <= 1) return;

    let newIndex;
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % list.length;
    } else {
      newIndex = (currentIndex - 1 + list.length) % list.length;
    }

    const newItem = list[newIndex];
    const mime = getMimeType(newItem.name);
    const viewUrl = getViewUrl(newItem.path);

    if (type === 'image') setImageLoading(true);
    setPreviewFile({ ...newItem, mime, viewUrl });
  };

  // Actions
  const handleDelete = (item) => {
    setConfirmDialog({
      show: true,
      title: `Delete ${item.isDirectory ? 'Folder' : 'File'}`,
      message: `Are you sure you want to delete "${item.name}"? ${item.isDirectory ? 'This will delete all contents inside.' : ''} This action cannot be undone.`,
      onConfirm: async () => {
        try {
          await axios.delete(`${API_URL}/system-storage/delete`, {
            headers: getAuthHeaders(),
            data: { path: item.path }
          });
          showToast(`"${item.name}" deleted successfully`);
          browsePath(currentPath);
        } catch (error) {
          showToast(error.response?.data?.error || 'Failed to delete', 'error');
        }
        setConfirmDialog({ show: false });
      }
    });
  };

  const handleDownload = (item) => {
    const token = getLackoffToken();
    triggerBrowserDownload(
      `${API_URL}/system-storage/download?path=${encodeURIComponent(item.path)}&token=${token}`
    );
  };

  const handlePreview = async (item) => {
    const mime = getMimeType(item.name);
    const viewUrl = getViewUrl(item.path);

    if (mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml') {
      try {
        const response = await axios.get(viewUrl, { responseType: 'text' });
        setTextContent(response.data);
        setPreviewFile({ ...item, mime, viewUrl });
      } catch (error) {
        showToast('Failed to load file', 'error');
      }
    } else {
      if (mime.startsWith('image/')) setImageLoading(true);
      setPreviewFile({ ...item, mime, viewUrl });
    }
  };

  const closePreview = () => {
    setPreviewFile(null);
    setTextContent('');
    setImageLoading(false);
  };

  const handleItemClick = (item) => {
    if (item.isDirectory) {
      navigateTo(item.path);
    } else if (isPreviewable(item.name)) {
      handlePreview(item);
    }
  };

  const breadcrumbs = currentPath.split('/').filter(Boolean);
  const diskUsagePercent = diskInfo ? ((diskInfo.used / diskInfo.size) * 100).toFixed(1) : 0;
  const sortedItems = getSortedItems();
  const visibleItems = sortedItems.slice(0, displayCount);
  const hasMore = displayCount < sortedItems.length;
  const SortIcon = sortOrder === 'asc' ? FaSortAmountUp : FaSortAmountDown;

  // Preview helpers
  const previewFileType = previewFile ? getFileType(previewFile.name) : null;
  const previewList = previewFile ? getPreviewableFiles(previewFileType) : [];
  const previewIndex = previewFile ? getCurrentPreviewIndex() : -1;
  const showArrows = previewList.length > 1 && ['image', 'video', 'audio'].includes(previewFileType);

  // Render a single list row
  const renderListRow = (item, index) => (
    <div
      key={item.path || index}
      className={`ss-file-row ${item.isDirectory ? 'ss-file-row-dir' : ''} ${item.error ? 'ss-file-row-error' : ''}`}
      onClick={() => !item.error && handleItemClick(item)}
    >
      <span className="ss-col-name">
        {getFileIcon(item.name, item.isDirectory)}
        <span className="ss-file-name">{item.name}</span>
        {item.error && <span className="ss-permission-badge">No Access</span>}
      </span>
      <span className="ss-col-size">
        {item.isDirectory ? '-' : formatFileSize(item.size)}
      </span>
      <span className="ss-col-modified">
        {item.modified ? new Date(item.modified).toLocaleDateString() : '-'}
      </span>
      <span className="ss-col-actions" onClick={(e) => e.stopPropagation()}>
        {!item.error && !item.isDirectory && isPreviewable(item.name) && (
          <button className="ss-btn ss-btn-action ss-btn-view" onClick={() => handlePreview(item)} title="Preview">
            <FaEye />
          </button>
        )}
        {!item.error && (
          <button className="ss-btn ss-btn-action ss-btn-share" onClick={() => {
            setShareItem({
              systemPath: item.path,
              type: item.isDirectory ? 'system-folder' : 'system-file',
              name: item.name
            });
            setShowShareModal(true);
          }} title="Share">
            <FaShareAlt />
          </button>
        )}
        {!item.error && !item.isDirectory && (
          <button className="ss-btn ss-btn-action ss-btn-download" onClick={() => handleDownload(item)} title="Download">
            <FaDownload />
          </button>
        )}
        {!item.error && (
          <button className="ss-btn ss-btn-action ss-btn-delete" onClick={() => handleDelete(item)} title="Delete">
            <FaTrash />
          </button>
        )}
      </span>
    </div>
  );

  // Render a single grid card
  const renderGridCard = (item, index) => {
    const fileType = !item.isDirectory && !item.error ? getFileType(item.name) : null;
    return (
    <div
      key={item.path || index}
      className={`ss-grid-item ${item.isDirectory ? 'ss-grid-item-dir' : ''} ${item.error ? 'ss-grid-item-error' : ''}`}
      onClick={() => !item.error && handleItemClick(item)}
    >
      <div className="ss-grid-thumbnail">
        {fileType === 'image' || fileType === 'video' ? (
          <img src={getThumbUrl(item.path)} alt={item.name} className="ss-grid-thumb-img" loading="lazy" decoding="async" onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling && (e.target.nextSibling.style.display = 'flex'); }} />
        ) : (
          <div className="ss-grid-icon-large">
            {getFileIcon(item.name, item.isDirectory)}
          </div>
        )}
        {(fileType === 'image' || fileType === 'video') && (
          <div className="ss-grid-icon-large ss-grid-thumb-fallback" style={{ display: 'none' }}>
            {getFileIcon(item.name, false)}
          </div>
        )}
      </div>
      <div className="ss-grid-info">
        <span className="ss-grid-name" title={item.name}>{item.name}</span>
        <span className="ss-grid-meta">
          {item.isDirectory ? 'Folder' : formatFileSize(item.size)}
        </span>
      </div>
      {/* Info button on top-left */}
      {!item.error && !item.isDirectory && (
        <button
          className="ss-grid-info-btn"
          onClick={(e) => { e.stopPropagation(); setFileInfoItem(item); }}
          title="File Properties"
        >
          <FaInfoCircle />
        </button>
      )}
      {!item.error && (
        <div className="ss-grid-actions" onClick={(e) => e.stopPropagation()}>
          {!item.isDirectory && isPreviewable(item.name) && (
            <button className="ss-btn ss-btn-action ss-btn-view" onClick={() => handlePreview(item)} title="Preview">
              <FaEye />
            </button>
          )}
          <button className="ss-btn ss-btn-action ss-btn-share" onClick={() => {
            setShareItem({
              systemPath: item.path,
              type: item.isDirectory ? 'system-folder' : 'system-file',
              name: item.name
            });
            setShowShareModal(true);
          }} title="Share">
            <FaShareAlt />
          </button>
          {!item.isDirectory && (
            <button className="ss-btn ss-btn-action ss-btn-download" onClick={() => handleDownload(item)} title="Download">
              <FaDownload />
            </button>
          )}
          <button className="ss-btn ss-btn-action ss-btn-delete" onClick={() => handleDelete(item)} title="Delete">
            <FaTrash />
          </button>
        </div>
      )}
      {item.error && <span className="ss-permission-badge ss-grid-badge">No Access</span>}
    </div>
    );
  };

  return (
    <div className="ss-management">
      {/* Header */}
      <div className="ss-header">
        <h2><FaHdd /> System Storage</h2>
        <div className="ss-header-right">
          <div className="ss-drive-selector">
            <select
              value={selectedDrive}
              onChange={(e) => handleDriveChange(e.target.value)}
              className="ss-drive-dropdown"
            >
              <option value="all">All Drives</option>
              {drives.map((drive, i) => (
                <option key={i} value={drive.mountPoint}>
                  {drive.name} ({formatFileSize(drive.size)})
                </option>
              ))}
            </select>
          </div>
          {diskInfo && (
            <div className="ss-disk-info">
              <div className="ss-disk-bar-container">
                <div className="ss-disk-bar" style={{ width: `${diskUsagePercent}%` }}></div>
              </div>
              <span className="ss-disk-text">
                {formatFileSize(diskInfo.used)} / {formatFileSize(diskInfo.size)} ({diskUsagePercent}%)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="ss-toolbar">
        <div className="ss-nav-buttons">
          <button className="ss-btn ss-btn-nav" onClick={goBack} disabled={currentPath === '/'} title="Go Back">
            <FaArrowLeft />
          </button>
          <button className="ss-btn ss-btn-nav" onClick={goHome} title="Go to Root">
            <FaHome />
          </button>
        </div>

        <div className="ss-breadcrumbs">
          <span className="ss-breadcrumb-item ss-breadcrumb-clickable" onClick={goHome}>/</span>
          {breadcrumbs.map((part, index) => {
            const fullPath = '/' + breadcrumbs.slice(0, index + 1).join('/');
            return (
              <React.Fragment key={index}>
                <FaChevronRight className="ss-breadcrumb-separator" />
                <span
                  className="ss-breadcrumb-item ss-breadcrumb-clickable"
                  onClick={() => navigateTo(fullPath)}
                >
                  {part}
                </span>
              </React.Fragment>
            );
          })}
        </div>

        <div className="ss-toolbar-right">
          <span className="ss-item-count">{sortedItems.length} items</span>
          <select
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setDisplayCount(ITEMS_PER_PAGE); }}
            className="ss-sort-select"
          >
            <option value="all">All Types</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="audio">Audio</option>
            <option value="document">Documents</option>
            <option value="code">Code</option>
            <option value="archive">Archives</option>
            <option value="other">Other</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value); setDisplayCount(ITEMS_PER_PAGE); }}
            className="ss-sort-select"
          >
            <option value="name">Name</option>
            <option value="size">Size</option>
            <option value="date">Date</option>
          </select>
          <button
            className="ss-btn ss-btn-nav"
            onClick={() => { setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc'); setDisplayCount(ITEMS_PER_PAGE); }}
            title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
          >
            <SortIcon />
          </button>
          <button
            className={`ss-btn ss-btn-nav ${viewMode === 'list' ? 'ss-btn-active' : ''}`}
            onClick={() => { setViewMode('list'); setDisplayCount(ITEMS_PER_PAGE); }}
            title="List View"
          >
            <FaList />
          </button>
          <button
            className={`ss-btn ss-btn-nav ${viewMode === 'grid' ? 'ss-btn-active' : ''}`}
            onClick={() => { setViewMode('grid'); setDisplayCount(ITEMS_PER_PAGE); }}
            title="Grid View"
          >
            <FaThLarge />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="ss-loading">
          <FaSpinner className="ss-spinner" />
          <span>Loading...</span>
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="ss-empty">This directory is empty</div>
      ) : viewMode === 'list' ? (
        /* LIST VIEW with InfiniteScroll */
        <div className="ss-file-list" id="ssScrollableList">
          <div className="ss-file-list-header">
            <span className={`ss-col-name ss-sortable ${sortBy === 'name' ? 'ss-sort-active' : ''}`} onClick={() => toggleSort('name')}>
              Name {sortBy === 'name' && <SortIcon className="ss-sort-icon" />}
            </span>
            <span className={`ss-col-size ss-sortable ${sortBy === 'size' ? 'ss-sort-active' : ''}`} onClick={() => toggleSort('size')}>
              Size {sortBy === 'size' && <SortIcon className="ss-sort-icon" />}
            </span>
            <span className={`ss-col-modified ss-sortable ${sortBy === 'date' ? 'ss-sort-active' : ''}`} onClick={() => toggleSort('date')}>
              Modified {sortBy === 'date' && <SortIcon className="ss-sort-icon" />}
            </span>
            <span className="ss-col-actions">Actions</span>
          </div>

          {visibleItems.map((item, index) => renderListRow(item, index))}
          <LoadMore hasMore={hasMore} onMore={loadMore} remaining={sortedItems.length - displayCount} />
        </div>
      ) : (
        /* GRID VIEW with InfiniteScroll */
        <div className="ss-grid-wrapper" id="ssScrollableGrid">
          <div className="ss-grid">
            {visibleItems.map((item, index) => renderGridCard(item, index))}
          </div>
          <LoadMore hasMore={hasMore} onMore={loadMore} remaining={sortedItems.length - displayCount} />
        </div>
      )}

      {/* Fullscreen Preview for Images */}
      {previewFile && previewFileType === 'image' && (
        <div className="ss-fullscreen-overlay" onClick={closePreview}>
          <div className="ss-fullscreen-name">{previewFile.name}</div>
          <button className="ss-fullscreen-close" onClick={closePreview}>&times;</button>
          <button
            className="ss-fullscreen-download"
            onClick={(e) => { e.stopPropagation(); handleDownload(previewFile); }}
            title="Download"
          >
            <FaDownload />
          </button>

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-left"
              onClick={(e) => { e.stopPropagation(); navigatePreview('prev'); }}
            >
              <FaChevronLeft />
            </button>
          )}

          {imageLoading && (
            <div className="ss-fullscreen-loading">
              <div className="ss-fullscreen-spinner"></div>
              <span style={{ color: '#fff' }}>Loading image...</span>
            </div>
          )}

          <img
            src={getImageUrl(previewFile.path)}
            alt={previewFile.name}
            className="ss-fullscreen-image"
            onClick={(e) => e.stopPropagation()}
            style={{ display: imageLoading ? 'none' : 'block' }}
            onLoad={() => setImageLoading(false)}
            onError={() => setImageLoading(false)}
          />

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-right"
              onClick={(e) => { e.stopPropagation(); navigatePreview('next'); }}
            >
              <FaChevronRight />
            </button>
          )}

          {showArrows && (
            <div className="ss-fullscreen-counter">
              {previewIndex + 1} / {previewList.length}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Preview for Videos */}
      {previewFile && previewFileType === 'video' && (
        <div className="ss-fullscreen-overlay" onClick={closePreview}>
          <div className="ss-fullscreen-name">{previewFile.name}</div>
          <button className="ss-fullscreen-close" onClick={closePreview}>&times;</button>
          <button
            className="ss-fullscreen-download"
            onClick={(e) => { e.stopPropagation(); handleDownload(previewFile); }}
            title="Download"
          >
            <FaDownload />
          </button>

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-left"
              onClick={(e) => { e.stopPropagation(); navigatePreview('prev'); }}
            >
              <FaChevronLeft />
            </button>
          )}

          <video
            key={previewFile.path}
            controls
            controlsList="nodownload"
            className="ss-fullscreen-video"
            onClick={(e) => e.stopPropagation()}
            preload="metadata"
            src={previewFile.viewUrl}
          >
            Your browser does not support the video tag.
          </video>

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-right"
              onClick={(e) => { e.stopPropagation(); navigatePreview('next'); }}
            >
              <FaChevronRight />
            </button>
          )}

          {showArrows && (
            <div className="ss-fullscreen-counter">
              {previewIndex + 1} / {previewList.length}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Preview for Audio */}
      {previewFile && previewFileType === 'audio' && (
        <div className="ss-fullscreen-overlay" onClick={closePreview}>
          <div className="ss-fullscreen-name">{previewFile.name}</div>
          <button className="ss-fullscreen-close" onClick={closePreview}>&times;</button>
          <button
            className="ss-fullscreen-download"
            onClick={(e) => { e.stopPropagation(); handleDownload(previewFile); }}
            title="Download"
          >
            <FaDownload />
          </button>

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-left"
              onClick={(e) => { e.stopPropagation(); navigatePreview('prev'); }}
            >
              <FaChevronLeft />
            </button>
          )}

          <div className="ss-fullscreen-audio" onClick={(e) => e.stopPropagation()}>
            <FaFileAudio style={{ fontSize: '80px', color: '#1e88e5', marginBottom: '20px' }} />
            <audio controls preload="metadata" key={previewFile.path}>
              <source src={previewFile.viewUrl} type={previewFile.mime} />
              Your browser does not support the audio tag.
            </audio>
          </div>

          {showArrows && (
            <button
              className="ss-fullscreen-arrow ss-fullscreen-arrow-right"
              onClick={(e) => { e.stopPropagation(); navigatePreview('next'); }}
            >
              <FaChevronRight />
            </button>
          )}

          {showArrows && (
            <div className="ss-fullscreen-counter">
              {previewIndex + 1} / {previewList.length}
            </div>
          )}
        </div>
      )}

      {/* Modal Preview for PDF/Text/Other */}
      {previewFile && !['image', 'video', 'audio'].includes(previewFileType) && (
        <div className="ss-preview-overlay" onClick={closePreview}>
          <div className="ss-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ss-preview-header">
              <h3>{previewFile.name}</h3>
              <div className="ss-preview-header-actions">
                <button className="ss-btn ss-btn-action ss-btn-download" onClick={() => handleDownload(previewFile)} title="Download">
                  <FaDownload />
                </button>
                <button className="ss-btn ss-btn-close" onClick={closePreview}>
                  <FaTimes />
                </button>
              </div>
            </div>
            <div className="ss-preview-content">
              {previewFile.mime === 'application/pdf' && (
                <iframe src={previewFile.viewUrl} title={previewFile.name} className="ss-preview-iframe" />
              )}
              {(previewFile.mime.startsWith('text/') || previewFile.mime === 'application/json' || previewFile.mime === 'application/xml') && (
                <pre className="ss-preview-text">{typeof textContent === 'string' ? textContent : JSON.stringify(textContent, null, 2)}</pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* File Properties Modal */}
      {fileInfoItem && (
        <div className="ss-preview-overlay" onClick={() => setFileInfoItem(null)}>
          <div className="ss-file-info-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ss-preview-header">
              <h3>File Properties</h3>
              <button className="ss-btn ss-btn-close" onClick={() => setFileInfoItem(null)}>
                <FaTimes />
              </button>
            </div>
            <div className="ss-file-info-body">
              <div className="ss-file-info-icon">
                {getFileIcon(fileInfoItem.name, false)}
              </div>
              <table className="ss-file-info-table">
                <tbody>
                  <tr>
                    <td className="ss-info-label">Name</td>
                    <td className="ss-info-value">{fileInfoItem.name}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">Kind</td>
                    <td className="ss-info-value">{getFileKind(fileInfoItem.name).charAt(0).toUpperCase() + getFileKind(fileInfoItem.name).slice(1)}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">Extension</td>
                    <td className="ss-info-value">.{fileInfoItem.name.split('.').pop().toLowerCase()}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">Size</td>
                    <td className="ss-info-value">{formatFileSize(fileInfoItem.size)}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">Modified</td>
                    <td className="ss-info-value">{fileInfoItem.modified ? new Date(fileInfoItem.modified).toLocaleString() : '-'}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">Path</td>
                    <td className="ss-info-value ss-info-path">{fileInfoItem.path}</td>
                  </tr>
                  <tr>
                    <td className="ss-info-label">MIME Type</td>
                    <td className="ss-info-value">{getMimeType(fileInfoItem.name)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      <ShareModal
        show={showShareModal}
        onClose={() => { setShowShareModal(false); setShareItem(null); }}
        item={shareItem}
      />

      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(prev => ({ ...prev, show: false }))}
        />
      )}

      <ConfirmDialog
        show={confirmDialog.show}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog({ show: false })}
      />
    </div>
  );
};

export default SystemStorageManagement;
