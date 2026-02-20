import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Header.css';

const Header = ({ onLoginClick }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const navigate = useNavigate();

  const handleProfileClick = () => {
    setShowDropdown(!showDropdown);
  };

  const handleProfileNavigate = () => {
    navigate('/profile');
    setShowDropdown(false);
  };

  const handleLogout = () => {
    logout();
    setShowDropdown(false);
    navigate('/login?platform=lackoff');
  };

  return (
    <header className="header">
      <div className="header-content">
        <div className="logo" onClick={() => navigate('/')}>
          <img src="/lackoff.svg" alt="Lackoff Logo" className="logo-icon" />
          <h2>Lackoff</h2>
        </div>

        <div className="header-right">
          {isAuthenticated ? (
            <div className="profile-container">
              <button className="profile-btn" onClick={handleProfileClick}>
                <div className="profile-icon">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
              </button>

              {showDropdown && (
                <div className="profile-dropdown">
                  <div className="dropdown-user-info">
                    <p className="dropdown-name">{user?.name || 'User'}</p>
                    <p className="dropdown-email">{user?.email || ''}</p>
                  </div>
                  <div className="dropdown-divider"></div>
                  <button className="dropdown-item" onClick={handleProfileNavigate}>
                    Profile
                  </button>
                  <button className="dropdown-item logout" onClick={handleLogout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="login-btn" onClick={() => navigate('/login?platform=lackoff')}>
              Login / Signup
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
