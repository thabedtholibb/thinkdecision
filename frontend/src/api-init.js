// API Client initialization - exposed to window for Babel JSX
// BASE_URL resolves per-environment: deploy can inject window.__APP_CONFIG__.API_URL
// (see DecideAI.html) so production never talks to localhost.
const BASE_URL = (window.__APP_CONFIG__ && window.__APP_CONFIG__.API_URL
  ? String(window.__APP_CONFIG__.API_URL).replace(/\/$/, '')
  : '') || 'http://localhost:3000/api/v1';

class APIClient {
  constructor() {
    this.token = null; // Store token in memory for Authorization header
    try {
      const hash = window.location.hash || "";
      if (hash.includes("googleToken=")) {
        const params = new URLSearchParams(hash.replace(/^#/, ""));
        const tok = params.get("googleToken");
        const newUser = params.get("newUser") === "1";
        if (tok) {
          this.token = tok;
          sessionStorage.setItem("decideai:token", tok);
          window.__DECIDEAI_GOOGLE_AUTH__ = { newUser };
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      } else {
        this.token = sessionStorage.getItem("decideai:token") || null;
      }
      const qs = new URLSearchParams(window.location.search || "");
      const authErr = qs.get("authError") || qs.get("error");
      if (authErr) {
        window.__DECIDEAI_GOOGLE_ERROR__ = authErr;
        qs.delete("authError");
        qs.delete("error");
        const cleanQs = qs.toString();
        window.history.replaceState(null, "", window.location.pathname + (cleanQs ? "?" + cleanQs : ""));
      }
    } catch (_) {}
  }

  setToken(token) {
    this.token = token || null;
    try {
      if (token) sessionStorage.setItem("decideai:token", token);
      else sessionStorage.removeItem("decideai:token");
    } catch (_) {}
    console.log('[API] Token stored:', token ? 'yes' : 'no');
  }

  normalizeResponse(rawData, status = 200) {
    // Normalize response to consistent format: { success, data, message?, error? }
    if (!rawData) {
      return { success: status < 400, data: null };
    }

    // If response already has 'success' field, use as-is
    if (typeof rawData.success === 'boolean') {
      return rawData;
    }

    // If response has 'data' field, it's already wrapped
    if (rawData.data !== undefined) {
      return {
        success: status < 400,
        data: rawData.data,
        message: rawData.message,
        error: rawData.error
      };
    }

    // If response has 'error' field, it's an error response
    if (rawData.error) {
      return {
        success: false,
        data: null,
        error: rawData.error,
        message: rawData.message || rawData.error.message
      };
    }

    // Otherwise, treat entire response as data
    return {
      success: status < 400,
      data: rawData,
      message: rawData.message
    };
  }

  async request(method, endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const body = options.body ? JSON.stringify(options.body) : undefined;

    try {
      const response = await fetch(url, {
        method,
        headers,
        body,
        credentials: 'include', // Send cookies with every request
        signal: options.signal, // Lets callers (e.g. hooks) cancel a stale request
      });

      const rawData = await response.json();
      const normalized = this.normalizeResponse(rawData, response.status);

      // Auth endpoints manage their own failures (wrong password, missing
      // session) — broadcasting auth:expired for them re-triggers logout(),
      // which calls /auth/logout, which 401s, which broadcasts again:
      // an infinite loop that freezes the UI with thousands of errors.
      const isAuthEndpoint = endpoint.startsWith('/auth/');

      if (response.status === 401 && !isAuthEndpoint) {
        // Try to refresh token before failing
        if (normalized.error?.code === 'TOKEN_EXPIRED') {
          try {
            const refreshResponse = await fetch(`${BASE_URL}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
            });

            if (refreshResponse.ok) {
              // Token refreshed, retry original request
              return this.request(method, endpoint, options);
            }
          } catch (refreshError) {
            console.error('[API] Token refresh failed:', refreshError);
          }
        }

        this.setToken(null);
        window.dispatchEvent(new CustomEvent('auth:expired', {
          detail: { code: normalized.error?.code, message: normalized.message }
        }));
      }

      if (!response.ok) {
        if (!(options.quiet401 && response.status === 401)) {
          console.warn(`[API Error] ${response.status}:`, normalized.message, normalized);
        }
        const serverMessage = normalized.message || normalized.error?.message || 'API Error';
        // Backend messages are English; known error codes get the UI language.
        // api-init.js loads before the i18n dictionaries, but this runs at
        // request time, long after they're defined.
        const code = normalized.error?.code;
        const codeKey = code && `apiError.${code}`;
        const lang = document.documentElement.lang === 'id' ? 'id' : 'en';
        const localized = codeKey && window.translate ? window.translate(codeKey, lang) : codeKey;
        const error = new Error(localized && localized !== codeKey ? localized : serverMessage);
        error.status = response.status;
        error.code = normalized.error?.code;
        error.details = normalized.error?.details;
        throw error;
      }

      return normalized;
    } catch (error) {
      if (!(options.quiet401 && error.status === 401)) {
        console.error(`[API] ${method} ${endpoint}:`, error);
      }
      throw error;
    }
  }

  get(endpoint, options) {
    return this.request('GET', endpoint, options);
  }

  post(endpoint, body, options) {
    return this.request('POST', endpoint, { ...options, body });
  }

  patch(endpoint, body, options) {
    return this.request('PATCH', endpoint, { ...options, body });
  }

  delete(endpoint, options) {
    return this.request('DELETE', endpoint, options);
  }
}

const apiClient = new APIClient();

// Auth Service
const authService = {
  // Auth is carried entirely by the httpOnly session cookie the backend
  // sets on these responses (sent automatically via `credentials: 'include'`
  // in request()) — there is no token in the response body to store.
  async registerCreator(data) {
    const res = await apiClient.post('/auth/register', {
      name: data.name,
      institution: data.institution,
      email: data.email,
      password: data.password,
      defaultMethod: data.defaultMethod || 'AHP',
    });
    if (res?.token) apiClient.setToken(res.token);
    return res;
  },

  async loginCreator(email, password) {
    const res = await apiClient.post('/auth/login/creator', { email, password });
    if (res?.token) apiClient.setToken(res.token);
    return res;
  },

  async loginExpert(email, password) {
    const res = await apiClient.post('/auth/login/expert', { email, password });
    if (res?.token) apiClient.setToken(res.token);
    return res;
  },

  async completeProfile(data) {
    return apiClient.patch('/users/me/profile', data);
  },

  async logout() {
    apiClient.setToken(null);
    await apiClient.post('/auth/logout', {});
  },

  // Session probe: 401 here just means "visitor not logged in", not an error.
  async getMe() {
    return apiClient.get('/users/me', { quiet401: true });
  },

  // Redirects browser to backend Google OAuth 2.0 (Gmail) flow.
  async loginWithGoogle(role = 'creator') {
    const cfg = await apiClient.get('/auth/google/config');
    if (!cfg?.data?.configured) {
      throw new Error('Google Sign-In is not configured on this server yet (set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in backend/.env).');
    }
    window.location.href = `${BASE_URL}/auth/google?role=${encodeURIComponent(role)}`;
  },
};

// Cases Service
const casesService = {
  async createCase(caseData) {
    const response = await apiClient.post('/cases', caseData);
    return response;
  },

  async getCases(filters = {}, options) {
    let endpoint = '/cases';
    if (Object.keys(filters).length > 0) {
      const params = new URLSearchParams(filters).toString();
      endpoint += `?${params}`;
    }
    const response = await apiClient.get(endpoint, options);
    return response;
  },

  async getCaseById(caseId, options) {
    const response = await apiClient.get(`/cases/${caseId}`, options);
    return response;
  },

  async publishCase(caseData) {
    // Save case with all details (info, criteria, alternatives, experts)
    const response = await apiClient.post('/cases/publish', caseData);
    return response;
  },

  async publishExisting(caseId) {
    const response = await apiClient.post(`/cases/${caseId}/publish`, {});
    return response;
  },

  async deleteCase(caseId) {
    const response = await apiClient.delete(`/cases/${caseId}`);
    return response;
  },

  async updateCase(caseId, caseData) {
    const response = await apiClient.request('PUT', `/cases/${caseId}`, { body: caseData });
    return response;
  },
};

// Experts Service
const expertsService = {
  async getExpertDashboard() {
    const response = await apiClient.get('/experts/dashboard');
    return response;
  },

  async inviteExpert(email) {
    const response = await apiClient.post('/experts/invite', { email });
    return response;
  },

  async getAllExperts() {
    const response = await apiClient.get('/experts');
    return response;
  },

  async createExpert(expertData) {
    const response = await apiClient.post('/experts', expertData);
    return response;
  },

  async getActiveExperts() {
    const response = await apiClient.get('/experts/active');
    return response;
  },

  async resetPassword(expertId) {
    const response = await apiClient.post(`/experts/${expertId}/reset-password`, {});
    return response;
  },

  async deleteExpert(expertId) {
    const response = await apiClient.delete(`/experts/${expertId}`);
    return response;
  },
};

// Judgments Service
const judgmentsService = {
  async saveJudgment(caseId, levelId, judgments, notes) {
    const response = await apiClient.post(`/cases/${caseId}/judgments/${levelId}`, {
      judgments,
      notes,
    });
    return response;
  },

  async saveDraft(caseId, levelId, comparisons, order) {
    const response = await apiClient.request('PUT', `/judgments/${levelId}`, {
      body: order ? { caseId, order, comparisons } : { caseId, levelId, comparisons }
    });
    return response;
  },

  async submitJudgments(expertId, caseId) {
    const response = await apiClient.post(`/judgments/${expertId}/submit`, { caseId });
    return response;
  },

  // Saved judgments (drafts + submitted) of the logged-in expert for a case,
  // as [{ levelId, comparisons, notes, submitted }] — used to restore the
  // fill screen instead of starting from an empty matrix.
  async getMyJudgments(caseId) {
    const response = await apiClient.get(`/judgments/${caseId}/mine`);
    return response;
  },

  async getProgress(expertId, caseId) {
    const response = await apiClient.get(`/judgments/${expertId}/${caseId}/progress`);
    return response;
  },
};

// Results Service
const resultsService = {
  async getResults(caseId, method = 'AIJ') {
    const response = await apiClient.get(`/results/${caseId}?method=${method}`);
    return response;
  },
};

// Add method to cases service too for convenience
casesService.getResults = async (caseId, method = 'AIJ') => {
  const response = await apiClient.get(`/results/${caseId}?method=${method}`);
  return response;
};

casesService.getDiscrepancy = async (caseId) => {
  const response = await apiClient.get(`/results/${caseId}/discrepancy`);
  return response;
};

casesService.getMethods = async () => apiClient.get('/methods');

casesService.saveFacilitatorJudgments = async (caseId, expertId, payload) => {
  return apiClient.post(`/cases/${caseId}/experts/${expertId}/facilitator-judgments`, payload);
};

// Notifications Service
const notificationsService = {
  async getNotifications(page = 1, limit = 20, options) {
    const response = await apiClient.get(`/notifications?page=${page}&limit=${limit}`, options);
    return response;
  },

  async getRecentNotifications(limit = 10) {
    const response = await apiClient.get(`/notifications?limit=${limit}`);
    return response;
  },

  async markAsRead(notificationId) {
    const response = await apiClient.patch(`/notifications/${notificationId}`, { read: true });
    return response;
  },

  async markAllAsRead() {
    const response = await apiClient.post('/notifications/mark-all-read', {});
    return response;
  },
};

// Analytics Service
const analyticsService = {
  async getCreatorAnalytics() {
    const response = await apiClient.get('/analytics/dashboard');
    return response;
  },
};

// Expose all services to window
Object.assign(window, {
  apiClient,
  authService,
  casesService,
  expertsService,
  judgmentsService,
  resultsService,
  notificationsService,
  analyticsService,
});
