import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import AIChatbot from '../chat/AIChatbot';
import {
  LayoutDashboard, Users, Receipt, Ticket, Map, MessageSquare,
  BarChart3, Settings, LogOut, Menu, X, Bot, Bell, ChevronDown,
  Wifi, UserCog
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/billing', label: 'Billing', icon: Receipt },
  { to: '/tickets', label: 'Tickets', icon: Ticket },
  { to: '/zones', label: 'Zones / NAS', icon: Wifi, role: 'admin' },
  { to: '/sms', label: 'SMS', icon: MessageSquare, role: 'manager' },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/users', label: 'Users', icon: UserCog, role: 'admin' },
  { to: '/settings', label: 'Settings', icon: Settings, role: 'admin' },
];

export default function Layout() {
  const { user, logout, isAdmin, isManager } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();

  const canView = (item) => {
    if (!item.role) return true;
    if (item.role === 'admin') return isAdmin;
    if (item.role === 'manager') return isManager;
    return false;
  };

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
        <div className="sidebar-header">
          {sidebarOpen && (
            <div className="logo">
              <Wifi size={18} className="logo-icon" />
              <div>
                <div className="logo-name">MyNet ISP</div>
                <div className="logo-sub">Admin Panel v2.0</div>
              </div>
            </div>
          )}
          <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.filter(canView).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              title={!sidebarOpen ? item.label : undefined}
            >
              <item.icon size={17} />
              {sidebarOpen && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            className={`nav-item ${chatOpen ? 'active' : ''}`}
            onClick={() => setChatOpen(!chatOpen)}
            title={!sidebarOpen ? 'AI Assistant' : undefined}
          >
            <Bot size={17} />
            {sidebarOpen && <span>AI Assistant</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="main-area">
        {/* Topbar */}
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="page-title" id="page-title">Dashboard</h1>
          </div>
          <div className="topbar-right">
            <button className="icon-btn" title="Notifications">
              <Bell size={17} />
              <span className="notif-dot" />
            </button>
            <div className="profile-menu" onClick={() => setProfileOpen(!profileOpen)}>
              <div className="avatar">{user?.name?.[0]?.toUpperCase()}</div>
              {profileOpen && (
                <div className="profile-dropdown">
                  <div className="profile-name">{user?.name}</div>
                  <div className="profile-role">{user?.role}</div>
                  <hr />
                  <button onClick={() => navigate('/settings')}>Settings</button>
                  <button className="logout-btn" onClick={logout}>
                    <LogOut size={14} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="content">
          <Outlet />
        </main>
      </div>

      {/* AI Chatbot */}
      {chatOpen && <AIChatbot onClose={() => setChatOpen(false)} />}

      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; }
        .layout { display: flex; height: 100vh; overflow: hidden; }

        /* Sidebar */
        .sidebar { width: 220px; min-width: 220px; background: #1e293b; border-right: 1px solid #334155; display: flex; flex-direction: column; transition: all .2s; overflow: hidden; }
        .sidebar.collapsed { width: 56px; min-width: 56px; }
        .sidebar-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 12px; border-bottom: 1px solid #334155; min-height: 56px; }
        .logo { display: flex; align-items: center; gap: 10px; overflow: hidden; }
        .logo-icon { color: #38bdf8; flex-shrink: 0; }
        .logo-name { font-size: 13px; font-weight: 600; color: #f1f5f9; white-space: nowrap; }
        .logo-sub { font-size: 10px; color: #64748b; }
        .toggle-btn { background: none; border: none; color: #64748b; cursor: pointer; padding: 4px; border-radius: 4px; flex-shrink: 0; display: flex; }
        .toggle-btn:hover { background: #334155; color: #94a3b8; }

        .sidebar-nav { flex: 1; padding: 8px 6px; overflow-y: auto; overflow-x: hidden; }
        .sidebar-footer { padding: 8px 6px; border-top: 1px solid #334155; }
        .nav-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 6px; font-size: 13px; color: #94a3b8; text-decoration: none; margin-bottom: 2px; transition: all .15s; cursor: pointer; background: none; border: none; width: 100%; white-space: nowrap; overflow: hidden; }
        .nav-item:hover { background: #334155; color: #e2e8f0; }
        .nav-item.active { background: #0f172a; color: #38bdf8; font-weight: 500; }
        .nav-item svg { flex-shrink: 0; }

        /* Main */
        .main-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; background: #0f172a; }
        .topbar { height: 56px; min-height: 56px; background: #1e293b; border-bottom: 1px solid #334155; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; }
        .page-title { font-size: 15px; font-weight: 600; color: #f1f5f9; }
        .topbar-right { display: flex; align-items: center; gap: 10px; }
        .icon-btn { background: none; border: none; color: #64748b; cursor: pointer; padding: 6px; border-radius: 6px; position: relative; display: flex; }
        .icon-btn:hover { background: #334155; color: #94a3b8; }
        .notif-dot { position: absolute; top: 4px; right: 4px; width: 6px; height: 6px; background: #f59e0b; border-radius: 50%; }
        .profile-menu { position: relative; cursor: pointer; }
        .avatar { width: 30px; height: 30px; border-radius: 50%; background: #0284c7; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: #fff; }
        .profile-dropdown { position: absolute; right: 0; top: 36px; background: #1e293b; border: 1px solid #334155; border-radius: 8px; width: 180px; padding: 8px; z-index: 100; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
        .profile-name { font-size: 13px; font-weight: 500; color: #f1f5f9; padding: 4px 6px; }
        .profile-role { font-size: 11px; color: #64748b; padding: 0 6px 6px; text-transform: capitalize; }
        .profile-dropdown hr { border-color: #334155; margin: 4px 0; }
        .profile-dropdown button { display: flex; align-items: center; gap: 8px; width: 100%; background: none; border: none; color: #94a3b8; font-size: 13px; padding: 7px 8px; border-radius: 5px; cursor: pointer; text-align: left; }
        .profile-dropdown button:hover { background: #334155; color: #e2e8f0; }
        .logout-btn { color: #f87171 !important; }

        .content { flex: 1; overflow-y: auto; padding: 20px; }

        /* Cards */
        .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }
        .card-title { font-size: 13px; font-weight: 500; color: #94a3b8; margin-bottom: 12px; }

        /* Stats grid */
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; margin-bottom: 20px; }
        .stat-card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }
        .stat-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 6px; }
        .stat-value { font-size: 24px; font-weight: 600; color: #f1f5f9; }
        .stat-sub { font-size: 11px; color: #22c55e; margin-top: 4px; }
        .stat-sub.warn { color: #f59e0b; }
        .stat-sub.danger { color: #ef4444; }

        /* Table */
        .table-wrap { background: #1e293b; border: 1px solid #334155; border-radius: 10px; overflow: hidden; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { background: #0f172a; padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 500; color: #64748b; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid #334155; }
        td { padding: 10px 14px; border-bottom: 1px solid #1e293b; color: #cbd5e1; }
        tr:last-child td { border-bottom: none; }
        tr:hover td { background: #0f172a; }

        /* Badges */
        .badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 20px; font-size: 11px; font-weight: 500; }
        .badge-green { background: #052e16; color: #22c55e; }
        .badge-red { background: #2d0a0a; color: #ef4444; }
        .badge-yellow { background: #2d1b00; color: #f59e0b; }
        .badge-blue { background: #0c1a35; color: #38bdf8; }
        .badge-gray { background: #1e293b; color: #64748b; }
        .badge-purple { background: #1e1035; color: #a78bfa; }

        /* Buttons */
        .btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 7px; font-size: 13px; font-weight: 500; border: none; cursor: pointer; transition: all .15s; text-decoration: none; }
        .btn-primary { background: #0284c7; color: #fff; }
        .btn-primary:hover { background: #0369a1; }
        .btn-secondary { background: #334155; color: #e2e8f0; }
        .btn-secondary:hover { background: #475569; }
        .btn-danger { background: #dc2626; color: #fff; }
        .btn-danger:hover { background: #b91c1c; }
        .btn-success { background: #16a34a; color: #fff; }
        .btn-success:hover { background: #15803d; }
        .btn-sm { padding: 4px 10px; font-size: 12px; }
        .btn-ghost { background: transparent; color: #64748b; }
        .btn-ghost:hover { background: #334155; color: #e2e8f0; }

        /* Forms */
        .form-group { margin-bottom: 14px; }
        .form-label { font-size: 12px; font-weight: 500; color: #94a3b8; margin-bottom: 5px; display: block; }
        .form-input { width: 100%; background: #0f172a; border: 1px solid #334155; border-radius: 7px; padding: 8px 12px; font-size: 13px; color: #e2e8f0; font-family: inherit; transition: border .15s; }
        .form-input:focus { outline: none; border-color: #0284c7; }
        .form-select { width: 100%; background: #0f172a; border: 1px solid #334155; border-radius: 7px; padding: 8px 12px; font-size: 13px; color: #e2e8f0; font-family: inherit; cursor: pointer; }
        .form-select:focus { outline: none; border-color: #0284c7; }
        .form-textarea { width: 100%; background: #0f172a; border: 1px solid #334155; border-radius: 7px; padding: 8px 12px; font-size: 13px; color: #e2e8f0; font-family: inherit; resize: vertical; min-height: 80px; }
        .form-textarea:focus { outline: none; border-color: #0284c7; }

        /* Modal */
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.7); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 20px; }
        .modal { background: #1e293b; border: 1px solid #334155; border-radius: 12px; width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto; }
        .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #334155; }
        .modal-title { font-size: 15px; font-weight: 600; color: #f1f5f9; }
        .modal-body { padding: 20px; }
        .modal-footer { padding: 14px 20px; border-top: 1px solid #334155; display: flex; justify-content: flex-end; gap: 10px; }

        /* Page header */
        .page-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
        .page-heading { font-size: 20px; font-weight: 600; color: #f1f5f9; }
        .page-sub { font-size: 13px; color: #64748b; margin-top: 2px; }

        /* Filters */
        .filters { display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
        .filter-input { background: #1e293b; border: 1px solid #334155; border-radius: 7px; padding: 7px 12px; font-size: 13px; color: #e2e8f0; font-family: inherit; }
        .filter-input:focus { outline: none; border-color: #0284c7; }

        /* Pagination */
        .pagination { display: flex; align-items: center; gap: 8px; margin-top: 16px; justify-content: flex-end; }
        .page-btn { background: #1e293b; border: 1px solid #334155; color: #94a3b8; padding: 5px 11px; border-radius: 5px; font-size: 12px; cursor: pointer; }
        .page-btn:hover:not(:disabled) { background: #334155; color: #e2e8f0; }
        .page-btn:disabled { opacity: .4; cursor: not-allowed; }
        .page-btn.current { background: #0284c7; border-color: #0284c7; color: #fff; }
        .page-info { font-size: 12px; color: #64748b; }

        /* Loading */
        .loading { display: flex; align-items: center; justify-content: center; padding: 60px; color: #64748b; font-size: 13px; }
        .spinner { width: 24px; height: 24px; border: 2px solid #334155; border-top-color: #38bdf8; border-radius: 50%; animation: spin .6s linear infinite; margin-right: 10px; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Empty state */
        .empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px; color: #64748b; font-size: 13px; gap: 8px; }
        .empty-icon { font-size: 32px; opacity: .4; }

        /* Grid layouts */
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; }

        /* Responsive */
        @media (max-width: 768px) {
          .sidebar { width: 56px; min-width: 56px; }
          .sidebar.open { position: fixed; width: 220px; z-index: 300; height: 100vh; }
          .grid-2, .grid-3 { grid-template-columns: 1fr; }
          .stats-grid { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </div>
  );
}
