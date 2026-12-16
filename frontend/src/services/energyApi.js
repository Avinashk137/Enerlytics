/**
 * Centralized API client for ENERLYTICS FastAPI backend.
 * Reads base URL from VITE_API_BASE_URL environment variable.
 */

const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status = 500, detail = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

function emitApiStatus(status) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('enerlytics:api-status', { detail: status }));
  }
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

async function fetchWithIpv4Fallback(path, options) {
  const primaryUrl = `${API_BASE_URL}${path}`;
  try {
    return await fetch(primaryUrl, options);
  } catch (networkErr) {
    // On Windows, `localhost` often resolves to IPv6 ::1 while uvicorn binds 127.0.0.1.
    if (API_BASE_URL.includes('://localhost')) {
      const fallbackUrl = `${API_BASE_URL.replace('://localhost', '://127.0.0.1')}${path}`;
      return await fetch(fallbackUrl, options);
    }
    throw networkErr;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetchWithIpv4Fallback(path, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (networkErr) {
    emitApiStatus('offline');
    throw new ApiError(
      `Unable to reach ENERLYTICS API at ${API_BASE_URL}. Ensure the FastAPI server is running.`,
      0,
      networkErr?.message
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const detailMessage =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(
      typeof detailMessage === 'string' ? detailMessage : JSON.stringify(detailMessage),
      response.status,
      data
    );
  }

  emitApiStatus('connected');
  return data;
}

export const energyApi = {
  getHealth() {
    return request('/api/health');
  },

  getSummary() {
    return request('/api/summary');
  },

  getZones(params = {}) {
    return request(`/api/zones${buildQueryString(params)}`);
  },

  getMonthlyAnalytics(params = {}) {
    return request(`/api/analytics/monthly${buildQueryString(params)}`);
  },

  getCorrelationAnalytics(params = {}) {
    return request(`/api/analytics/correlation${buildQueryString(params)}`);
  },

  async getEventAnalytics(params = {}) {
    try {
      return await request(`/api/analytics/events${buildQueryString(params)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        return request(`/api/events-comparison${buildQueryString(params)}`);
      }
      throw err;
    }
  },

  getModelPerformance(params = {}) {
    return request(`/api/analytics/model-performance${buildQueryString(params)}`);
  },

  getDataset(params = {}) {
    return request(`/api/dataset${buildQueryString(params)}`);
  },

  getDatasetExportUrl(params = {}) {
    return `${API_BASE_URL}/api/dataset/export${buildQueryString(params)}`;
  },

  predictDemand(payload) {
    return request('/api/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export default energyApi;
