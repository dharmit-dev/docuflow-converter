import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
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
  if (error.response && error.response.data instanceof Blob) {
    try {
      const text = await error.response.data.text();
      const json = JSON.parse(text);
      return json.detail || 'Conversion failed on the server.';
    } catch {
      return 'Server returned an unexpected error.';
    }
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Cannot connect to backend server. Make sure FastAPI is running on http://localhost:8000.';
  }
  return error.message || 'Something went wrong.';
}

export async function processConversion({ endpoint, formData, fallbackFilename, onProgress }) {
  try {
    const response = await api.post(endpoint, formData, {
      responseType: 'blob',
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
