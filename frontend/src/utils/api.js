import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('isp_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const msg = error.response?.data?.error || 'Something went wrong';
    if (error.response?.status === 401) {
      localStorage.removeItem('isp_token');
      localStorage.removeItem('isp_user');
      window.location.href = '/login';
      return Promise.reject(error);
    }
    if (error.response?.status !== 404) {
      toast.error(msg);
    }
    return Promise.reject(error);
  }
);

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
  listUsers: () => api.get('/auth/users'),
  createUser: (data) => api.post('/auth/users', data),
  toggleUser: (id) => api.patch(`/auth/users/${id}/toggle`),
};

// Dashboard
export const dashboardAPI = {
  get: () => api.get('/dashboard'),
  getInsights: () => api.get('/dashboard/insights'),
};

// Customers
export const customersAPI = {
  list: (params) => api.get('/customers', { params }),
  get: (id) => api.get(`/customers/${id}`),
  create: (data) => api.post('/customers', data),
  update: (id, data) => api.put(`/customers/${id}`, data),
  suspend: (id, data) => api.patch(`/customers/${id}/suspend`, data),
  activate: (id) => api.patch(`/customers/${id}/activate`),
  delete: (id) => api.delete(`/customers/${id}`),
  stats: () => api.get('/customers/stats'),
};

// Zones
export const zonesAPI = {
  list: () => api.get('/zones'),
  create: (data) => api.post('/zones', data),
  update: (id, data) => api.put(`/zones/${id}`, data),
  delete: (id) => api.delete(`/zones/${id}`),
};

// Packages
export const packagesAPI = {
  list: () => api.get('/packages'),
  create: (data) => api.post('/packages', data),
  update: (id, data) => api.put(`/packages/${id}`, data),
};

// Invoices
export const invoicesAPI = {
  list: (params) => api.get('/invoices', { params }),
  get: (id) => api.get(`/invoices/${id}`),
  create: (data) => api.post('/invoices', data),
};

// Payments
export const paymentsAPI = {
  list: (params) => api.get('/payments', { params }),
  record: (data) => api.post('/payments', data),
  stats: () => api.get('/payments/stats'),
};

// Tickets
export const ticketsAPI = {
  list: (params) => api.get('/tickets', { params }),
  get: (id) => api.get(`/tickets/${id}`),
  create: (data) => api.post('/tickets', data),
  update: (id, data) => api.put(`/tickets/${id}`, data),
  reply: (id, data) => api.post(`/tickets/${id}/reply`, data),
  close: (id) => api.patch(`/tickets/${id}/close`),
  stats: () => api.get('/tickets/stats'),
  getAISuggestion: (id) => api.get(`/tickets/${id}/ai-suggestion`),
};

// SMS
export const smsAPI = {
  log: (params) => api.get('/sms/log', { params }),
  templates: () => api.get('/sms/templates'),
  updateTemplate: (id, data) => api.put(`/sms/templates/${id}`, data),
  sendCustom: (data) => api.post('/sms/send-custom', data),
  sendBulkDue: () => api.post('/sms/send-bulk-due'),
};

// Chat
export const chatAPI = {
  sendMessage: (data) => api.post('/chat/message', data),
  getHistory: (sessionId) => api.get(`/chat/session/${sessionId}`),
  clearSession: (sessionId) => api.delete(`/chat/session/${sessionId}`),
};

// Reports
export const reportsAPI = {
  get: (params) => api.get('/reports', { params }),
};

// Settings
export const settingsAPI = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
};

// bKash
export const bkashAPI = {
  createPayment: (data) => api.post('/bkash/create-payment', data),
  executePayment: (data) => api.post('/bkash/execute-payment', data),
};

export default api;
