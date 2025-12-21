import type { Source, DataPoint } from '../types';

const API_BASE = '/api';

class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new ApiError(response.status, message);
  }
  return response.json();
}

// Sources API
export async function fetchSources(): Promise<Source[]> {
  const response = await fetch(`${API_BASE}/sources`);
  return handleResponse<Source[]>(response);
}

export async function fetchSource(id: string): Promise<Source> {
  const response = await fetch(`${API_BASE}/sources/${id}`);
  return handleResponse<Source>(response);
}

export async function fetchSourceData(
  id: string,
  limit: number = 100
): Promise<DataPoint[]> {
  const response = await fetch(`${API_BASE}/sources/${id}/data?limit=${limit}`);
  return handleResponse<DataPoint[]>(response);
}

// Health API
export async function checkHealth(): Promise<{ status: string; timestamp: number }> {
  const response = await fetch(`${API_BASE}/health`);
  return handleResponse(response);
}
