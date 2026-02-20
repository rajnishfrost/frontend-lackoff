import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { appAPI } from '../services/api';
import './Home.css';

const Home = () => {
  const { isAuthenticated } = useAuth();
  const [selectedApp, setSelectedApp] = useState(null);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchApps();
  }, []);

  const fetchApps = async () => {
    try {
      setLoading(true);
      const data = await appAPI.getApps();
      setApps(data);
      setError('');
    } catch (err) {
      setError(err.message);
      console.error('Error fetching apps:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAppClick = (app) => {
    if (app.url && app.url !== '#') {
      let url = app.url;
      if (isAuthenticated) {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        if (storedUser?.token) {
          const urlObj = new URL(app.url);
          urlObj.searchParams.set('token', storedUser.token);
          url = urlObj.toString();
        }
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      setSelectedApp(app);
    }
  };

  const handleBackToDrawer = () => {
    setSelectedApp(null);
  };

  const renderIcon = (app) => {
    let iconType = app.iconType;

    // Auto-detect icon type if not specified
    if (!iconType) {
      if (app.icon.startsWith('<svg')) {
        iconType = 'svg';
      } else if (app.icon.startsWith('http://') || app.icon.startsWith('https://') || app.icon.startsWith('/')) {
        iconType = 'image';
      } else {
        iconType = 'emoji';
      }
    }

    switch (iconType) {
      case 'image':
        return <img src={app.icon} alt={app.name} className="app-icon-img" />;
      case 'svg':
        return <div dangerouslySetInnerHTML={{ __html: app.icon }} className="app-icon-svg" />;
      case 'emoji':
      default:
        return <div className="app-icon-emoji" style={{ color: app.color }}>{app.icon}</div>;
    }
  };

  return (
    <div className="home-page">
      {!selectedApp ? (
        <div className="app-drawer">
          <div className="drawer-header">
            <h1>Apps</h1>
            <p className="drawer-subtitle">Choose an app to get started</p>
          </div>

          {loading ? (
            <div className="loading-message">Loading apps...</div>
          ) : error ? (
            <div className="error-message">{error}</div>
          ) : apps.length === 0 ? (
            <div className="no-apps-message">No apps available. Please add some apps.</div>
          ) : (
            <div className="app-grid">
              {apps.map((app) => (
                <div
                  key={app._id}
                  className="app-card"
                  onClick={() => handleAppClick(app)}
                >
                  <div className="app-icon">
                    {renderIcon(app)}
                  </div>
                  <div className="app-name">{app.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="app-view">
          <div className="app-view-header">
            <button className="back-to-drawer" onClick={handleBackToDrawer}>
              ← Back to Apps
            </button>
            <h2>{selectedApp.name}</h2>
          </div>
          <div className="app-content">
            <div className="app-placeholder">
              <div className="placeholder-icon">{selectedApp.icon}</div>
              <h3>{selectedApp.name} Content</h3>
              <p>This is where the {selectedApp.name.toLowerCase()} app content would be displayed.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
