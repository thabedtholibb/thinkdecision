import { invoke } from '@tauri-apps/api/core';

const isTauri = () => typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);

const MODE_KEY = 'decideai:collabMode'; // 'local' | 'online'
const SERVER_KEY = 'decideai:serverUrl';

function getMode() {
  if (!isTauri()) return 'online';
  return localStorage.getItem(MODE_KEY) || 'local';
}

function setMode(mode) {
  localStorage.setItem(MODE_KEY, mode === 'online' ? 'online' : 'local');
  window.dispatchEvent(new CustomEvent('decideai:mode-changed', { detail: { mode } }));
}

function getServerUrl() {
  return (
    localStorage.getItem(SERVER_KEY) ||
    window.__APP_CONFIG__?.API_URL ||
    import.meta.env?.VITE_API_URL ||
    'https://thinkdecision-api.vercel.app/api/v1'
  ).replace(/\/$/, '');
}

function setServerUrl(url) {
  localStorage.setItem(SERVER_KEY, String(url || '').trim().replace(/\/$/, ''));
}

let onlineBearerToken = null;

async function httpRequest(method, endpoint, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (onlineBearerToken) {
    headers['Authorization'] = `Bearer ${onlineBearerToken}`;
  }
  const res = await fetch(`${getServerUrl()}${endpoint}`, {
    method,
    headers,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.message || data?.error?.message || 'API Error');
    err.status = res.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

const ok = (data) => ({ success: true, data });

// ============================================================================
// Dual-Mode Service Adapter (Local SQLite via Tauri IPC <-> Online HTTP API)
// ============================================================================
const authService = {
  async getMe() {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_get_local_profile'));
    }
    return httpRequest('GET', '/users/me');
  },
  async loginCreator(email, password) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_switch_local_role', { role: 'creator' }));
    }
    return httpRequest('POST', '/auth/login/creator', { email, password });
  },
  async loginExpert(email, password) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_switch_local_role', { role: 'expert' }));
    }
    return httpRequest('POST', '/auth/login/expert', { email, password });
  },
  async registerCreator(data) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_get_local_profile'));
    }
    return httpRequest('POST', '/auth/register', data);
  },
  async logout() {
    onlineBearerToken = null;
    if (getMode() === 'local') return ok(null);
    return httpRequest('POST', '/auth/logout', {});
  },
  async loginWithGoogle(role = 'creator') {
    if (isTauri()) {
      const outcome = await invoke('cmd_google_sign_in', {
        serverUrl: getServerUrl(),
        role,
      });
      if (outcome?.token) onlineBearerToken = outcome.token;
      setMode('online');
      return ok({ user: outcome?.user || outcome });
    }
    window.location.href = `${getServerUrl()}/auth/google?role=${encodeURIComponent(role)}`;
    return ok(null);
  },
};

const casesService = {
  async getCases() {
    if (getMode() === 'local') return ok(await invoke('cmd_list_cases'));
    return httpRequest('GET', '/cases');
  },
  async getCaseById(caseId) {
    if (getMode() === 'local') return ok(await invoke('cmd_get_case_detail', { caseId }));
    return httpRequest('GET', `/cases/${caseId}`);
  },
  async createCase(caseData) {
    if (getMode() === 'local') return ok(await invoke('cmd_create_case', { input: caseData }));
    return httpRequest('POST', '/cases', caseData);
  },
  async publishCase(caseData) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_create_case', { input: { ...caseData, publish: true } }));
    }
    return httpRequest('POST', '/cases/publish', caseData);
  },
  async deleteCase(caseId) {
    if (getMode() === 'local') return ok(await invoke('cmd_delete_case', { caseId }));
    return httpRequest('DELETE', `/cases/${caseId}`);
  },
  async getResults(caseId, method = 'AIJ') {
    if (getMode() === 'local') return ok(await invoke('cmd_compute_results', { caseId, method }));
    return httpRequest('GET', `/results/${caseId}?method=${method}`);
  },
  async getMethods() {
    if (getMode() === 'local') return ok(await invoke('cmd_list_methods'));
    return httpRequest('GET', '/methods');
  },
  async saveFacilitatorJudgments(caseId, expertId, payload) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_save_facilitator_judgments', { caseId, expertId, input: payload }));
    }
    return httpRequest('POST', `/cases/${caseId}/experts/${expertId}/facilitator-judgments`, payload);
  },
};

const expertsService = {
  async getAllExperts() {
    if (getMode() === 'local') return ok(await invoke('cmd_list_experts'));
    return httpRequest('GET', '/experts');
  },
  async getActiveExperts() {
    if (getMode() === 'local') return ok(await invoke('cmd_list_experts'));
    return httpRequest('GET', '/experts/active');
  },
  async getExpertDashboard() {
    if (getMode() === 'local') return ok(await invoke('cmd_list_cases'));
    return httpRequest('GET', '/experts/dashboard');
  },
  async createExpert(expertData) {
    if (getMode() === 'local') return ok(await invoke('cmd_upsert_expert', { input: expertData }));
    return httpRequest('POST', '/experts', expertData);
  },
};

const judgmentsService = {
  async saveJudgment(caseId, levelId, judgments, notes) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_save_judgment', { caseId, levelId, matrix: judgments, notes, submitted: false }));
    }
    return httpRequest('POST', `/cases/${caseId}/judgments/${levelId}`, { judgments, notes });
  },
  async saveDraft(caseId, levelId, comparisons, order) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_save_judgment', { caseId, levelId, matrix: comparisons, matrixOrder: order || null, submitted: false }));
    }
    return httpRequest('PUT', `/judgments/${levelId}`, { caseId, levelId, comparisons, order });
  },
  async submitJudgments(expertId, caseId) {
    if (getMode() === 'local') {
      return ok(await invoke('cmd_submit_judgments', { caseId, expertId }));
    }
    return httpRequest('POST', `/judgments/${expertId}/submit`, { caseId });
  },
  async getMyJudgments(caseId) {
    if (getMode() === 'local') return ok(await invoke('cmd_get_my_judgments', { caseId }));
    return httpRequest('GET', `/judgments/${caseId}/mine`);
  },
};

const resultsService = {
  getResults: casesService.getResults,
};

const notificationsService = {
  async getNotifications() {
    if (getMode() === 'local') return ok([]);
    return httpRequest('GET', '/notifications');
  },
  async getRecentNotifications() {
    if (getMode() === 'local') return ok([]);
    return httpRequest('GET', '/notifications?limit=10');
  },
  async markAsRead(id) {
    if (getMode() === 'local') return ok(null);
    return httpRequest('PATCH', `/notifications/${id}`, { read: true });
  },
  async markAllAsRead() {
    if (getMode() === 'local') return ok(null);
    return httpRequest('POST', '/notifications/mark-all-read', {});
  },
};

const analyticsService = {
  async getCreatorAnalytics() {
    if (getMode() === 'local') {
      const cases = await invoke('cmd_list_cases');
      return ok({
        stats: {
          totalCases: cases.length,
          activeCases: cases.filter((c) => c.status === 'active').length,
          avgCR: 0,
          avgFillTime: 0,
          totalExperts: cases.reduce((s, c) => s + (c.totalExperts || 0), 0),
          invitationConversion: 1,
        },
        trends: [],
        crDistribution: [],
        topExperts: [],
      });
    }
    return httpRequest('GET', '/analytics/dashboard');
  },
};

// Desktop-exclusive offline/online collaboration controls
const desktopService = {
  isTauri,
  getMode,
  setMode,
  getServerUrl,
  setServerUrl,
  exportCasePackage: (caseId, targetExpert = null) =>
    invoke('cmd_export_case_package', { caseId, targetExpert }),
  importCasePackage: (jsonContent) =>
    invoke('cmd_import_case_package', { jsonContent }),
  exportExpertResponse: (caseId, originCaseId = null) =>
    invoke('cmd_export_expert_response', { caseId, originCaseId }),
  importExpertResponse: (targetCaseId, jsonContent) =>
    invoke('cmd_import_expert_response', { targetCaseId, jsonContent }),
  startLanSession: (caseId, port = 8787) =>
    invoke('cmd_start_lan_session', { caseId, port }),
  stopLanSession: () =>
    invoke('cmd_stop_lan_session'),
  syncCaseOnline: (caseId, serverUrl, authToken) =>
    invoke('cmd_sync_case_online', { caseId, serverUrl: serverUrl || getServerUrl(), authToken }),
};

Object.assign(window, {
  authService,
  casesService,
  expertsService,
  judgmentsService,
  resultsService,
  notificationsService,
  analyticsService,
  desktopService,
});
