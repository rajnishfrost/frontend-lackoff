import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FaPlus, FaEdit, FaTrash, FaTimes, FaSave } from 'react-icons/fa';
import { useAuth } from './storageAuth';
import Toast from './Toast';
import ConfirmDialog from './ConfirmDialog';
import './RoleManagement.css';

const AVAILABLE_MODULES = [
  { key: 'user-management', label: 'User Management' },
  { key: 'ss-management', label: 'System Storage Management' },
  { key: 'role-management', label: 'Role Management' },
];

const RoleManagement = () => {
  const { API_URL, getAuthHeaders } = useAuth();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    displayName: '',
    description: '',
    modules: []
  });
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ show: false, roleId: null, roleName: '' });

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    if (showModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showModal]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/roles`, {
        headers: getAuthHeaders()
      });
      setRoles(response.data);
    } catch (error) {
      console.error('Error fetching roles:', error);
      showToast('Failed to fetch roles', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingRole) {
        await axios.put(`${API_URL}/roles/${editingRole._id}`, {
          displayName: formData.displayName,
          description: formData.description,
          modules: formData.modules
        }, {
          headers: getAuthHeaders()
        });
        showToast('Role updated successfully', 'success');
      } else {
        await axios.post(`${API_URL}/roles`, formData, {
          headers: getAuthHeaders()
        });
        showToast('Role created successfully', 'success');
      }

      setShowModal(false);
      setEditingRole(null);
      resetForm();
      fetchRoles();
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Operation failed';
      showToast(errorMessage, 'error');
    }
  };

  const handleEdit = (role) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      displayName: role.displayName,
      description: role.description || '',
      modules: role.modules || []
    });
    setShowModal(true);
  };

  const handleDelete = async (roleId) => {
    try {
      await axios.delete(`${API_URL}/roles/${roleId}`, {
        headers: getAuthHeaders()
      });
      showToast('Role deleted successfully', 'success');
      fetchRoles();
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Failed to delete role';
      showToast(errorMessage, 'error');
    }
    setConfirmDelete({ show: false, roleId: null, roleName: '' });
  };

  const handleModuleToggle = (moduleKey) => {
    setFormData(prev => ({
      ...prev,
      modules: prev.modules.includes(moduleKey)
        ? prev.modules.filter(m => m !== moduleKey)
        : [...prev.modules, moduleKey]
    }));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      displayName: '',
      description: '',
      modules: []
    });
  };

  const openAddModal = () => {
    setEditingRole(null);
    resetForm();
    setShowModal(true);
  };

  if (loading) {
    return <div className="role-management-loading">Loading roles...</div>;
  }

  return (
    <div className="role-management">
      <div className="role-management-header">
        <h2>Role Management</h2>
        <button className="btn-add-role" onClick={openAddModal}>
          <FaPlus /> Add Role
        </button>
      </div>

      <div className="roles-table-container">
        <table className="roles-table">
          <thead>
            <tr>
              <th>Display Name</th>
              <th>Role Name</th>
              <th>Modules</th>
              <th>Type</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {roles.filter(r => r.name !== 'user').map(role => (
              <tr key={role._id}>
                <td>{role.displayName}</td>
                <td><code className="role-name-code">{role.name}</code></td>
                <td>
                  <div className="module-badges">
                    {(role.modules || []).length > 0 ? (
                      role.modules.map(mod => {
                        const moduleInfo = AVAILABLE_MODULES.find(m => m.key === mod);
                        return (
                          <span key={mod} className="module-badge">
                            {moduleInfo ? moduleInfo.label : mod}
                          </span>
                        );
                      })
                    ) : (
                      <span className="no-modules">No modules</span>
                    )}
                  </div>
                </td>
                <td>
                  {role.isSystemRole ? (
                    <span className="system-badge">System</span>
                  ) : (
                    <span className="custom-badge">Custom</span>
                  )}
                </td>
                <td>
                  <div className="action-buttons">
                    {role.name !== 'super_admin' && (
                      <>
                        <button
                          className="btn-edit"
                          onClick={() => handleEdit(role)}
                          title="Edit role"
                        >
                          <FaEdit />
                        </button>
                        <button
                          className="btn-delete"
                          onClick={() => setConfirmDelete({ show: true, roleId: role._id, roleName: role.displayName })}
                          title="Delete role"
                        >
                          <FaTrash />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingRole ? 'Edit Role' : 'Add New Role'}</h3>
              <button className="btn-close" onClick={() => setShowModal(false)}>
                <FaTimes />
              </button>
            </div>

            <form className="role-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Role Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                  placeholder="e.g. content_manager"
                  required
                  disabled={!!editingRole}
                />
                <small className="form-hint">Lowercase letters, numbers and underscores only</small>
              </div>

              <div className="form-group">
                <label>Display Name</label>
                <input
                  type="text"
                  value={formData.displayName}
                  onChange={e => setFormData({ ...formData, displayName: e.target.value })}
                  placeholder="e.g. Content Manager"
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of this role"
                />
              </div>

              <div className="form-group">
                <label>Admin Modules Access</label>
                <div className="modules-checklist">
                  {AVAILABLE_MODULES.map(mod => (
                    <label key={mod.key} className="module-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.modules.includes(mod.key)}
                        onChange={() => handleModuleToggle(mod.key)}
                      />
                      <span className="checkbox-label">{mod.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-save">
                  <FaSave /> {editingRole ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}

      {/* Confirm Delete */}
      {confirmDelete.show && (
        <ConfirmDialog
          title="Delete Role"
          message={`Are you sure you want to delete the role "${confirmDelete.roleName}"?`}
          onConfirm={() => handleDelete(confirmDelete.roleId)}
          onCancel={() => setConfirmDelete({ show: false, roleId: null, roleName: '' })}
        />
      )}
    </div>
  );
};

export default RoleManagement;
