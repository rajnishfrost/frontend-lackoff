import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FaPlus, FaEdit, FaTrash, FaTimes, FaSave, FaFolderOpen, FaEye, FaSync } from 'react-icons/fa';
import { useAuth } from './storageAuth';
import Toast from './Toast';
import ConfirmDialog from './ConfirmDialog';
import FolderBrowser from './FolderBrowser';
import AdminFileView from './AdminFileView';
import './UserManagement.css';

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

const UserManagement = () => {
  const { API_URL, getAuthHeaders } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    roleId: '',
    storageQuota: 5,
    storagePath: '',
    isActive: true
  });
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ show: false, userId: null, userName: '' });
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [viewingUser, setViewingUser] = useState(null);
  const [scanningUserId, setScanningUserId] = useState(null);

  useEffect(() => {
    fetchUsers();
    fetchRoles();
  }, []);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (showModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    // Cleanup on unmount
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showModal]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/users`, {
        headers: getAuthHeaders()
      });
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
      showToast('Failed to fetch users', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await axios.get(`${API_URL}/roles`, {
        headers: getAuthHeaders()
      });
      setRoles(response.data);
    } catch (error) {
      console.error('Error fetching roles:', error);
      showToast('Failed to fetch roles', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingUser) {
        // Update user
        await axios.put(`${API_URL}/users/${editingUser._id}`, formData, {
          headers: getAuthHeaders()
        });
        showToast('User updated successfully', 'success');
      } else {
        // Create user
        await axios.post(`${API_URL}/users`, formData, {
          headers: getAuthHeaders()
        });
        showToast('User created successfully', 'success');
      }

      setShowModal(false);
      setEditingUser(null);
      resetForm();
      fetchUsers();
    } catch (error) {
      console.error('Error saving user:', error);
      showToast(error.response?.data?.error || 'Failed to save user', 'error');
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name || '',
      email: user.email,
      password: '',
      roleId: user.role?._id || '',
      storageQuota: user.storageQuota,
      storagePath: user.storagePath || '',
      isActive: user.isActive
    });
    setShowModal(true);
  };

  // Walk the user's storage path on disk and index anything MongoDB is missing.
  // Safe to repeat - already-indexed entries are skipped.
  const handleScan = async (user) => {
    try {
      setScanningUserId(user._id);

      const response = await axios.post(`${API_URL}/users/${user._id}/scan`, {}, {
        headers: getAuthHeaders()
      });

      const { summary, errors = [] } = response.data;
      showToast(summary, errors.length > 0 ? 'error' : 'success');

      if (errors.length > 0) console.warn('Scan errors:', errors);

      fetchUsers();
    } catch (error) {
      console.error('Error scanning storage:', error);
      showToast(error.response?.data?.error || 'Failed to scan storage', 'error');
    } finally {
      setScanningUserId(null);
    }
  };

  const handleDeleteClick = (user) => {
    setConfirmDelete({ show: true, userId: user._id, userName: user.email });
  };

  const handleDelete = async () => {
    const userId = confirmDelete.userId;
    setConfirmDelete({ show: false, userId: null, userName: '' });

    if (!userId) return;

    try {
      await axios.delete(`${API_URL}/users/${userId}`, {
        headers: getAuthHeaders()
      });
      showToast('User deleted successfully', 'success');
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      showToast(error.response?.data?.error || 'Failed to delete user', 'error');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      roleId: '',
      storageQuota: 5,
      storagePath: '',
      isActive: true
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingUser(null);
    resetForm();
  };

  if (loading) {
    return <div className="user-management-loading">Loading users...</div>;
  }

  // Show full-page AdminFileView when viewing a user's storage
  if (viewingUser) {
    return (
      <AdminFileView
        user={viewingUser}
        onBack={() => setViewingUser(null)}
      />
    );
  }

  return (
    <div className="user-management">
      <div className="user-management-header">
        <h2>User Management</h2>
        <button className="btn-add-user" onClick={() => setShowModal(true)}>
          <FaPlus /> Add User
        </button>
      </div>

      <div className="users-table-container">
        <table className="users-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th>Storage Quota</th>
              <th>Used Storage</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user._id}>
                <td>{user.email}</td>
                <td>
                  <span className={`role-badge role-${user.role?.name || 'user'}`}>
                    {user.role?.displayName || 'User'}
                  </span>
                </td>
                <td>{user.storageQuota != null ? `${user.storageQuota} GB` : 'Unlimited'}</td>
                <td>{formatFileSize(user.usedStorage)}</td>
                <td>
                  <span className={`status-badge ${user.isActive ? 'active' : 'inactive'}`}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="action-buttons">
                    <button className="btn-view" onClick={() => setViewingUser(user)} title="View Storage">
                      <FaEye />
                    </button>
                    <button
                      className="btn-scan"
                      onClick={() => handleScan(user)}
                      disabled={scanningUserId === user._id}
                      title="Scan storage path and import files into the app"
                    >
                      <FaSync className={scanningUserId === user._id ? 'spinning' : ''} />
                    </button>
                    <button className="btn-edit" onClick={() => handleEdit(user)}>
                      <FaEdit />
                    </button>
                    <button className="btn-delete" onClick={() => handleDeleteClick(user)}>
                      <FaTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingUser ? 'Edit User' : 'Add New User'}</h3>
              <button className="btn-close" onClick={handleCloseModal}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="user-form">
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  required
                  placeholder="Enter full name"
                />
              </div>

              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  required
                  disabled={editingUser}
                />
              </div>

              <div className="form-group">
                <label>Password {editingUser && '(leave blank to keep current)'}</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required={!editingUser}
                />
              </div>

              <div className="form-group">
                <label>Role</label>
                <select
                  value={formData.roleId}
                  onChange={(e) => setFormData({...formData, roleId: e.target.value})}
                  required
                >
                  <option value="">Select Role</option>
                  {roles.map(role => (
                    <option key={role._id} value={role._id}>
                      {role.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Storage Quota (GB)</label>
                <input
                  type="number"
                  value={formData.storageQuota}
                  onChange={(e) => setFormData({...formData, storageQuota: parseInt(e.target.value)})}
                  required
                  min="1"
                />
              </div>

              <div className="form-group">
                <label>Storage Path</label>
                <div className="storage-path-input">
                  <input
                    type="text"
                    value={formData.storagePath}
                    onChange={(e) => setFormData({...formData, storagePath: e.target.value})}
                    placeholder="Click Browse to select a folder on the server"
                  />
                  <button
                    type="button"
                    className="btn-browse"
                    onClick={() => setShowFolderBrowser(true)}
                  >
                    <FaFolderOpen /> Browse
                  </button>
                </div>
                <small style={{ color: '#666', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  Leave blank to use default upload directory. Browse to pick a folder from the server's filesystem.
                </small>
              </div>

              <div className="form-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({...formData, isActive: e.target.checked})}
                  />
                  Active
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-save">
                  <FaSave /> {editingUser ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ show: false, message: '', type: 'success' })}
        />
      )}

      {/* Folder Browser */}
      {showFolderBrowser && (
        <FolderBrowser
          initialPath={formData.storagePath || '/'}
          onSelect={(selectedPath) => setFormData({...formData, storagePath: selectedPath})}
          onClose={() => setShowFolderBrowser(false)}
        />
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        show={confirmDelete.show}
        title="Delete User?"
        message={`Are you sure you want to delete the user "${confirmDelete.userName}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete({ show: false, userId: null, userName: '' })}
        danger={true}
      />
    </div>
  );
};

export default UserManagement;
