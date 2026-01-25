import { useState } from 'react';
import './Home.css';

const Home = () => {
  const [selectedApp, setSelectedApp] = useState(null);

  const apps = [
    { id: 1, name: 'Notes', icon: '📝', color: '#ffffff', url: 'https://www.google.com/keep' },
    { id: 2, name: 'Tasks', icon: '✓', color: '#ffffff', url: 'https://tasks.google.com' },
    { id: 3, name: 'Calendar', icon: '📅', color: '#ffffff', url: 'https://calendar.google.com' },
    { id: 4, name: 'Photos', icon: '📷', color: '#ffffff', url: 'https://photos.google.com' },
    { id: 5, name: 'Music', icon: '🎵', color: '#ffffff', url: 'https://music.youtube.com' },
    { id: 6, name: 'Settings', icon: '⚙️', color: '#ffffff', url: '#' },
  ];

  const handleAppClick = (app) => {
    if (app.url && app.url !== '#') {
      window.open(app.url, '_blank', 'noopener,noreferrer');
    } else {
      setSelectedApp(app);
    }
  };

  const handleBackToDrawer = () => {
    setSelectedApp(null);
  };

  return (
    <div className="home-page">
      {!selectedApp ? (
        <div className="app-drawer">
          <div className="drawer-header">
            <h1>Apps</h1>
            <p className="drawer-subtitle">Choose an app to get started</p>
          </div>

          <div className="app-grid">
            {apps.map((app) => (
              <div
                key={app.id}
                className="app-card"
                onClick={() => handleAppClick(app)}
              >
                <div className="app-icon" style={{ color: app.color }}>
                  {app.icon}
                </div>
                <div className="app-name">{app.name}</div>
              </div>
            ))}
          </div>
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
