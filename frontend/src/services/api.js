import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
const APP_API_KEY =
  import.meta.env.VITE_APP_API_KEY || 'df_live_9xK7mP2vQ8nL4wR6zT1cJ5yH3bN8fG0s';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'X-App-Key': APP_API_KEY,
  },
});

export async function checkBackendHealth() {
  try {
    const res = await api.get('/health', { timeout: 3000 });
    return res.data?.status === 'ok';
  } catch {
    return false;
  }
}

function extractFilename(headers, fallbackName) {
  const disposition = headers['content-disposition'];
  if (disposition) {
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (match && match[1]) {
      return match[1].replace(/['"]/g, '');
    }
  }
  return fallbackName;
}

async function parseBlobError(error) {
  const status = error.response?.status;
  if (status === 401) {
    return 'Unauthorized request: invalid or missing application API key.';
  }
  if (status === 429) {
    return 'Rate limit exceeded: too many requests. Please wait a minute and try again.';
  }

  if (error.response && error.response.data instanceof Blob) {
    try {
      const text = await error.response.data.text();
      const json = JSON.parse(text);
      if (status === 413) {
        return json.detail || 'File is too large for this tool (25 MB limit for heavy tools, 50 MB for lightweight tools).';
      }
      return json.detail || 'Conversion failed on the server.';
    } catch {
      if (status === 413) {
        return 'File exceeds the maximum allowed size limit (25 MB for heavy tools, 50 MB for lightweight tools).';
      }
      return 'Server returned an unexpected error.';
    }
  }
  if (status === 413) {
    return 'File exceeds the maximum allowed size limit (25 MB for heavy tools, 50 MB for lightweight tools).';
  }
  if (!error.response || error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
    const isLocalApi =
      API_BASE_URL.includes('localhost') || API_BASE_URL.includes('127.0.0.1');
    if (isLocalApi) {
      return 'Cannot connect to local backend server. Make sure FastAPI is running on http://localhost:8000.';
    }
    return 'Cloud server is waking up or restarting (free-tier memory limit). Please wait 15 seconds and try again with a smaller file (under 15 MB).';
  }
  return error.message || 'Something went wrong.';
}

async function wakeUpServer(maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await api.get('/health', { timeout: 60000 });
      return;
    } catch (err) {
      if (attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

export async function processConversion({ endpoint, formData, fallbackFilename, onProgress }) {
  try {
    await wakeUpServer();

    const response = await api.post(endpoint, formData, {
      responseType: 'blob',
      timeout: 120000,
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });

    const filename = extractFilename(response.headers, fallbackFilename);
    const blob = new Blob([response.data], { type: response.headers['content-type'] });
    const downloadUrl = URL.createObjectURL(blob);

    return { downloadUrl, filename, outputSize: blob.size, blob };
  } catch (error) {
    const message = await parseBlobError(error);
    throw new Error(message);
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file data.'));
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const base64 = result.split(',')[1] || '';
        resolve(base64);
      } else {
        reject(new Error('Unexpected FileReader result.'));
      }
    };
    reader.readAsDataURL(blob);
  });
}

export async function saveConvertedFile(blob, filename) {
  const base64Data = await blobToBase64(blob);
  const savedFile = await Filesystem.writeFile({
    path: filename,
    data: base64Data,
    directory: Directory.Cache,
  });
  await Share.share({
    title: filename,
    url: savedFile.uri,
  });
}

export async function triggerBrowserDownload(url, filename) {
  if (Capacitor.isNativePlatform()) {
    const response = await fetch(url);
    const blob = await response.blob();
    await saveConvertedFile(blob, filename);
    return;
  }

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
