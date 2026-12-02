// src/services/authService.js
import API_CONFIG from './Api.js';

class AuthService {
  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
    this.defaultHeaders = API_CONFIG.HEADERS;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: {
        ...this.defaultHeaders,
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const responseText = await response.text();
      let responseData = {};
      try {
        responseData = responseText ? JSON.parse(responseText) : {};
      } catch {
        responseData = { message: responseText };
      }
      
      if (!response.ok) {
        const error = new Error(responseData.message || responseData.detail || `HTTP error! status: ${response.status}`);
        error.status = response.status;
        error.data = responseData;
        throw error;
      }

      return responseData;
    } catch (error) {
      console.error('Auth API request failed:', error);
      if (error instanceof TypeError && error.message === "Failed to fetch") {
        throw new Error("Network error. Please check your internet connection.");
      }
      throw error;
    }
  }

  // Google Sign-In for Admin (ID token verified server-side)
  async getAdminAuthConfig() {
    return await this.request(API_CONFIG.ENDPOINTS.AUTH.ADMIN_AUTH_CONFIG, {
      method: 'GET',
    });
  }

  async adminGoogleLogin(idToken) {
    const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.ADMIN_GOOGLE_LOGIN, {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });

    if (response.token) {
      const adminUser = {
        username: response.username || response.email,
        email: response.email || response.username,
        name: response.name || response.email || response.username,
        picture: response.picture || null,
        token: response.token,
        expiresAt: response.expiresAt || null,
        authMethod: 'google',
        isAdmin: true,
      };

      localStorage.setItem('adminUser', JSON.stringify(adminUser));
      localStorage.setItem('adminToken', response.token);

      return {
        success: true,
        token: response.token,
        user: adminUser,
      };
    }

    return {
      success: false,
      message: response.message || 'Google admin sign-in failed',
    };
  }

  async verifyAdminSession(adminToken) {
    const token = adminToken || this.getAdminToken();
    if (!token || this.isTokenExpired(token)) {
      throw new Error('Admin session expired');
    }

    return await this.request(API_CONFIG.ENDPOINTS.AUTH.ADMIN_ME, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  }

  // Legacy Admin Login API (kept behind feature flag for rollback safety)
  async adminLogin(credentials) {
    const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.ADMIN_LOGIN, {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    if (response.token) {
      const adminUser = {
        username: response.username || credentials.username,
        email: response.email || response.username || credentials.username,
        name: response.name || response.username || credentials.username,
        picture: response.picture || null,
        token: response.token,
        expiresAt: response.expiresAt || null,
        authMethod: 'legacy',
        isAdmin: true,
        ...(response.user || {}),
      };

      localStorage.setItem('adminUser', JSON.stringify(adminUser));
      localStorage.setItem('adminToken', response.token);

      if (response.user) {
        localStorage.setItem('admin_data', JSON.stringify(response.user));
      }

      return {
        success: true,
        token: response.token,
        user: adminUser,
      };
    }

    return {
      success: false,
      message: response.message || 'Admin login failed',
    };
  }

  // Helper to build FormData from blog object
  buildBlogFormData(blogData) {
    if (blogData instanceof FormData) {
      return blogData;
    }

    const formData = new FormData();
    formData.append('title', blogData.title || '');
    formData.append('author', blogData.author || '');
    
    if (Array.isArray(blogData.sections)) {
      blogData.sections.forEach((section, index) => {
        formData.append(`sections[${index}].heading`, section.heading || '');
        if (section.subHeading) {
          formData.append(`sections[${index}].subHeading`, section.subHeading);
        }
        if (section.body) {
          formData.append(`sections[${index}].body`, section.body);
        }
        
        if (Array.isArray(section.images)) {
          section.images.forEach((image) => {
            if (image instanceof File) {
              formData.append(`sections[${index}].images`, image);
            }
          });
        }
        
        if (Array.isArray(section.references)) {
          section.references.forEach((reference, refIndex) => {
            if (reference && reference.trim()) {
              formData.append(`sections[${index}].references[${refIndex}]`, reference.trim());
            }
          });
        }
      });
    }
    return formData;
  }

  // Create Blog API (Admin Only)
  async createBlog(blogData, adminToken) {
    const token = adminToken || this.getAdminToken();
    const formData = this.buildBlogFormData(blogData);
    
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.BLOG.CREATE}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData,
    });

    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || `Blog creation failed with status ${response.status}`);
    }
    return responseData;
  }

  // Update Blog API (Admin Only)
  async updateBlog(id, blogData, adminToken) {
    const token = adminToken || this.getAdminToken();
    const formData = this.buildBlogFormData(blogData);
    
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.BLOG.UPDATE}/${id}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData,
    });

    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || `Blog update failed with status ${response.status}`);
    }
    return responseData;
  }

  // Delete Blog API (Admin Only)
  async deleteBlog(id, adminToken) {
    const token = adminToken || this.getAdminToken();
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.BLOG.DELETE}/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || `Blog deletion failed with status ${response.status}`);
    }
    return responseData;
  }

  // Get All Blogs API
  async getAllBlogs(adminToken) {
    const token = adminToken || this.getAdminToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.BLOG.GET_ALL}`, {
      method: 'GET',
      headers
    });

    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || `Failed to fetch blogs (${response.status})`);
    }
    return responseData;
  }

  // Get Blog By ID API
  async getBlogById(id, adminToken) {
    const token = adminToken || this.getAdminToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.BLOG.GET_BY_ID}/${id}`, {
      method: 'GET',
      headers
    });

    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || `Failed to fetch blog (${response.status})`);
    }
    return responseData;
  }

  getRequiredAdminToken(adminToken) {
    const token = adminToken || this.getAdminToken();
    if (!token || this.isTokenExpired(token)) {
      const error = new Error('Your admin session has expired. Please sign in again.');
      error.status = 401;
      error.code = 'SESSION_EXPIRED';
      throw error;
    }
    return token;
  }

  async parseEventResponse(response) {
    const responseText = await response.text();
    let responseData = {};
    try {
      responseData = responseText ? JSON.parse(responseText) : {};
    } catch {
      responseData = {};
    }

    if (!response.ok) {
      let message = responseData.message || responseData.detail;
      if (!message) {
        if (response.status === 401) {
          message = 'Your admin session has expired. Please sign in again.';
        } else if (response.status === 403) {
          message = 'You do not have permission to access admin event tools. Please sign in with an authorized admin account.';
        } else if (response.status === 413) {
          message = 'Maximum upload size exceeded. Please use a smaller image.';
        } else {
          message = 'Unable to complete the event request. Please try again.';
        }
      }
      const error = new Error(message);
      error.status = response.status;
      error.data = responseData;
      throw error;
    }

    return responseData;
  }

  createEventFormData(eventData, includeEmpty = false) {
    const formData = new FormData();
    Object.entries(eventData).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        if (includeEmpty) formData.append(key, value ?? '');
        return;
      }
      formData.append(key, value);
    });
    return formData;
  }

  async createUpcomingEvent(eventData, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const formData = this.createEventFormData(eventData);

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.UPCOMING}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    return this.parseEventResponse(response);
  }

  async updateUpcomingEvent(eventId, eventData, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const formData = this.createEventFormData(eventData);

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.UPCOMING}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    return this.parseEventResponse(response);
  }

  async archiveEvent(eventId, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.ARCHIVE_STATUS}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    return this.parseEventResponse(response);
  }

  async updateArchivedEvent(eventId, eventData, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const formData = this.createEventFormData(eventData);

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.ARCHIVED}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    return this.parseEventResponse(response);
  }

  async searchEvents(filters = {}, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const params = new URLSearchParams();
    const rawQuery = typeof filters.query === 'string' ? filters.query : filters.eventId;
    const normalizedQuery = rawQuery ? rawQuery.trim().replace(/\s+/g, ' ') : '';
    if (normalizedQuery) params.set('q', normalizedQuery);
    if (filters.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters.typeOfEvent && filters.typeOfEvent !== 'all') params.set('type_of_event', filters.typeOfEvent);

    const query = params.toString() ? `?${params.toString()}` : '';
    const headers = {
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.SEARCH}${query}`, {
      method: 'GET',
      headers,
    });

    return this.parseEventResponse(response);
  }

  async getEventParticipants(eventId, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const headers = {
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.PARTICIPANTS}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'GET',
      headers,
    });

    return this.parseEventResponse(response);
  }

  formatDateTimeForBackend(date) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:00`;
  }

  convertIstInputToServerDateTime(value) {
    if (!value) return value;
    const [datePart, timePart = '00:00'] = value.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    const istAsUtcMs = Date.UTC(year, month - 1, day, hour, minute || 0) - (5.5 * 60 * 60 * 1000);
    return this.formatDateTimeForBackend(new Date(istAsUtcMs));
  }

  async updateEventRegistrationWindow(eventId, windowData, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const normalizedWindowData = {
      registration_open_from: this.convertIstInputToServerDateTime(windowData.registration_open_from),
      registration_open_until: this.convertIstInputToServerDateTime(windowData.registration_open_until),
    };

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.REGISTRATION_WINDOW}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(normalizedWindowData),
    });

    return this.parseEventResponse(response);
  }

  async notifyEventParticipants(eventId, notificationData, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.NOTIFY_PARTICIPANTS}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(notificationData),
    });

    return this.parseEventResponse(response);
  }

  async deleteEvent(eventId, adminToken) {
    const token = this.getRequiredAdminToken(adminToken);
    const headers = {
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.DELETE}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      headers,
    });

    return this.parseEventResponse(response);
  }

  async getPublicEvents(status) {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    const query = params.toString() ? `?${params.toString()}` : '';

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.PUBLIC}${query}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    return this.parseEventResponse(response);
  }

  async registerForEvent(eventId, participantData) {
    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.EVENT.REGISTER_PUBLIC}?event_id=${encodeURIComponent(eventId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(participantData),
    });

    return this.parseEventResponse(response);
  }

  async resendOTP(emailData) {
  return await this.request(API_CONFIG.ENDPOINTS.AUTH.RESEND_OTP, {
    method: 'POST',
    body: JSON.stringify(emailData),
  });
}



  // NEW: Application Health API
  async checkHealth() {
    return await this.request(API_CONFIG.ENDPOINTS.HEALTH, {
      method: 'GET',
    });
  }

  // NEW: Password Update API
  async updatePassword(passwordData) {
    return await this.request(API_CONFIG.ENDPOINTS.AUTH.PASSWORD_UPDATE, {
      method: 'POST',
      body: JSON.stringify(passwordData),
    });
  }

 // REPLACE THIS EXISTING METHOD:
async sendContactForm(formData) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 100000);

    const response = await fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.CONTACT}`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        errorData = { message: await response.text() };
      }

      // Handle specific error responses from your API
      if (response.status === 413) {
        throw new Error('File size too large. Please upload a smaller file.');
      }
      
      if (response.status === 400) {
        const error = new Error(errorData.message || 'Validation failed');
        error.status = response.status;
        error.details = errorData.details || errorData.errors;
        throw error;
      }

      const error = new Error(errorData.message || `Request failed with status ${response.status}`);
      error.status = response.status;
      error.details = errorData.details || errorData.errors;
      throw error;
    }

    return await response.json();

  } catch (error) {
    console.error('Contact submission error:', error);
    
    let userMessage = 'Submission failed. Please try again.';
    if (error.name === 'AbortError') {
      userMessage = 'Request timed out. Please try again.';
    } else if (error.message.includes('Failed to fetch')) {
      userMessage = 'Network error. Please check your internet connection.';
    } else if (error.details) {
      // Format validation errors for display
      userMessage = Object.values(error.details).join(', ');
    } else if (error.message) {
      userMessage = error.message;
    }

    const enhancedError = new Error(userMessage);
    enhancedError.status = error.status;
    enhancedError.details = error.details;
    throw enhancedError;
  }
}

  // ADD THIS NEW METHOD:
createContactFormData(contactData) {
  const formData = new FormData();
  
  // Required fields
  formData.append('name', contactData.name);
  formData.append('email', contactData.email);
  formData.append('subject', contactData.subject);
  formData.append('message', contactData.message);
  
  // Optional file upload
  if (contactData.blogFile) {
    formData.append('blogFile', contactData.blogFile);
  }
  
  return formData;
}

  // ADD THIS NEW METHOD:
async submitContactForm(contactData) {
  const formData = this.createContactFormData(contactData);
  return await this.sendContactForm(formData);
}

  async register(userData) {
    const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.REGISTER, {
      method: 'POST',
      body: JSON.stringify(userData),
    });
        
    if (response.success) {
      localStorage.setItem('temp_user_email', userData.email);
      localStorage.setItem('registration_pending', 'true');
    }
        
    return response;
  }

  async verifyOTP(otpData) {
    const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.VERIFY_OTP, {
      method: 'POST',
      body: JSON.stringify(otpData),
    });
    
    if (response.message?.includes('successfully') || response.id) {
      localStorage.removeItem('temp_user_email');
      localStorage.removeItem('registration_pending');
      
      if (response.token) {
        localStorage.setItem('auth_token', response.token);
      }
      
      const userData = {
        id: response.id,
        name: response.name,
        email: response.email,
        occupation: response.occupation,
        profileImageUrl: response.profileImageUrl || null // Ensure this field exists
      };
      localStorage.setItem('user_data', JSON.stringify(userData));
      // Also store currentUser for consistency with other flows
      localStorage.setItem('currentUser', JSON.stringify({
        ...userData,
        token: response.token,
        verified: true // Assume verified after OTP
      }));
      
      return {
        success: true,
        user: userData,
        token: response.token
      };
    }
    
    return response;
  }

  async login(credentials) {
  const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.LOGIN, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  
  if (response.success && response.token) {
    // Check if user is verified before allowing login
    if (!response.user.verified) {
      // Remove any stored data and throw error
      this.logout();
      throw new Error('Account not verified. Please check your email for verification link.');
    }
    
    const currentUser = {
      email: response.user.email,
      token: response.token,
      ...response.user,
      profileImageUrl: response.user.profileImageUrl,
      verified: response.user.verified // Ensure verified status is stored
    };
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    localStorage.setItem('auth_token', response.token);
    localStorage.setItem('user_data', JSON.stringify(response.user));
  }
  
  return response;
}

  async loginWithPatron(patronCredentials) {
    const response = await this.request(API_CONFIG.ENDPOINTS.AUTH.LOGIN_PATRON, {
      method: 'POST',
      body: JSON.stringify(patronCredentials),
    });
        
    if (response.success && response.token) {
      const currentUser = {
        email: response.user.email,
        token: response.token,
        ...response.user,
        profileImageUrl: response.user.profileImageUrl // Ensure it's explicitly stored
      };
      localStorage.setItem('currentUser', JSON.stringify(currentUser));
      localStorage.setItem('auth_token', response.token);
      localStorage.setItem('user_data', JSON.stringify(response.user));
    }
    
    return response;
  }

  async getUserDetails(email) {
    const response = await this.request(
      `${API_CONFIG.ENDPOINTS.USER.GET_USER_DETAILS}?email=${encodeURIComponent(email)}`, 
      {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${this.getAuthToken()}` }
      }
    );
    
    return {
      id: response.id,
      name: response.name,
      email: response.email,
      occupation: response.occupation,
      profileImageUrl: response.profileImageUrl || null
    };
  }

  async forgotPassword(email) {
    return await this.request(API_CONFIG.ENDPOINTS.AUTH.FORGOT_PASSWORD, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json', 
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ email })
    });
  }

  async updateProfile(formData) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser?.token) {
      throw new Error('No authentication token found - please login again');
    }

    try {
      const response = await fetch(`${this.baseURL}/api/users/update-profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${currentUser.token}`,
        },
        body: formData
      });

      const responseData = await response.json();
      
      if (!response.ok) {
        throw new Error(responseData.message || `Profile update failed with status ${response.status}`);
      }

      if (responseData.id) {
        const updatedUser = {
          ...currentUser,
          name: responseData.name,
          occupation: responseData.occupation,
          profileImageUrl: responseData.profileImageUrl || null
        };

        localStorage.setItem('currentUser', JSON.stringify(updatedUser));
        localStorage.setItem('user_data', JSON.stringify({
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          occupation: updatedUser.occupation,
          profileImageUrl: updatedUser.profileImageUrl
        }));

        return responseData;
      }

      return responseData;
    } catch (error) {
      console.error('Profile update API error:', error);
      if (error instanceof TypeError && error.message === "Failed to fetch") {
        throw new Error("Network error. Please check your internet connection.");
      }
      throw error;
    }
  }

  isRegistrationPending() {
    return localStorage.getItem('registration_pending') === 'true';
  }

  getTempEmail() {
    return localStorage.getItem('temp_user_email');
  }

  isAuthenticated() {
    return !!localStorage.getItem('auth_token');
  }

  getCurrentUser() {
    const userData = localStorage.getItem('user_data');
    return userData ? JSON.parse(userData) : null;
  }

  getAuthToken() {
    return localStorage.getItem('auth_token');
  }

  // NEW: Get admin token
  getAdminToken() {
    return localStorage.getItem('adminToken');
  }

  getAdminUser() {
    try {
      const raw = localStorage.getItem('adminUser');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  isTokenExpired(token) {
    if (!token || typeof token !== 'string') return true;
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded));
      if (!payload.exp) return false;
      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }

  logout() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_data');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('temp_user_email');
    localStorage.removeItem('registration_pending');
  }

  adminLogout() {
    const token = this.getAdminToken();
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('admin_data');
    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      try {
        window.google.accounts.id.disableAutoSelect();
      } catch {
        // Ignore GIS cleanup errors
      }
    }
    if (token && !this.isTokenExpired(token)) {
      fetch(`${this.baseURL}${API_CONFIG.ENDPOINTS.AUTH.ADMIN_LOGOUT}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      }).catch(() => {});
    }
  }
}

const authService = new AuthService();
export default authService;
