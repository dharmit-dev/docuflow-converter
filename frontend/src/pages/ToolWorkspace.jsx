import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Download,
  RotateCcw,
  AlertCircle,
  Eye,
  EyeOff,
  Copy,
  Check,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import Dropzone from '../components/Dropzone';
import { processConversion, triggerBrowserDownload } from '../services/api';

function formatFileSize(bytes) {
  if (bytes == null || Number.isNaN(bytes)) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export default function ToolWorkspace({ tool, onBack }) {
  const [files, setFiles] = useState([]);
  const [pageRange, setPageRange] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [scanMode, setScanMode] = useState('magic');
  const [autoCrop, setAutoCrop] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [previewText, setPreviewText] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    setFiles([]);
    setPageRange('');
    setPassword('');
    setShowPassword(false);
    setScanMode('magic');
    setAutoCrop(true);
    setShowPreview(false);
    setPreviewText('');
    setCopiedText(false);
    setIsSlowRequest(false);
    setError('');
    setResult(null);
    setUploadProgress(0);
  }, [tool]);

  // Clean up object URL on unmount or reset
  useEffect(() => {
    return () => {
      if (result?.downloadUrl) {
        URL.revokeObjectURL(result.downloadUrl);
      }
    };
  }, [result]);

  const handleConvert = async () => {
    setError('');

    if (files.length < tool.minFiles) {
      setError(`Please select at least ${tool.minFiles} file(s) to continue.`);
      return;
    }

    if (tool.requiresPageRange && !pageRange.trim()) {
      setError('Please enter a valid page range (e.g. 1-3 or 1, 4, 6).');
      return;
    }

    if (tool.requiresPassword && !password.trim()) {
      setError('Please enter a password to continue.');
      return;
    }

    const totalInputSize = files.reduce((sum, file) => sum + file.size, 0);

    const formData = new FormData();
    if (tool.multiple) {
      files.forEach((file) => formData.append('files', file));
    } else {
      formData.append('file', files[0]);
    }

    if (tool.requiresPageRange) {
      formData.append('pages', pageRange.trim());
    }

    if (tool.requiresPassword) {
      formData.append('password', password);
    }

    if (tool.isScanner) {
      formData.append('mode', scanMode);
      formData.append('auto_crop', String(autoCrop));
    }

    setLoading(true);
    setIsSlowRequest(false);
    setUploadProgress(0);

    const slowTimer = setTimeout(() => {
      setIsSlowRequest(true);
    }, 5000);

    try {
      const output = await processConversion({
        endpoint: tool.endpoint,
        formData,
        fallbackFilename: tool.fallbackFilename,
        onProgress: setUploadProgress,
      });
      setResult({ ...output, inputSize: totalInputSize });
    } catch (err) {
      setError(err.message || 'Conversion failed.');
    } finally {
      clearTimeout(slowTimer);
      setIsSlowRequest(false);
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (result?.downloadUrl) {
      URL.revokeObjectURL(result.downloadUrl);
    }
    setFiles([]);
    setPageRange('');
    setPassword('');
    setShowPassword(false);
    setScanMode('magic');
    setAutoCrop(true);
    setShowPreview(false);
    setPreviewText('');
    setCopiedText(false);
    setIsSlowRequest(false);
    setError('');
    setResult(null);
    setUploadProgress(0);
  };

  const handleTogglePreview = async () => {
    if (showPreview) {
      setShowPreview(false);
      return;
    }
    if (!result) return;

    const lowerName = result.filename.toLowerCase();
    if (lowerName.endsWith('.txt')) {
      const text = await result.blob.text();
      setPreviewText(text);
      setShowPreview(true);
    } else if (lowerName.endsWith('.pdf')) {
      if (Capacitor.isNativePlatform()) {
        await triggerBrowserDownload(result.downloadUrl, result.filename);
      } else {
        setShowPreview(true);
      }
    } else {
      setShowPreview(true);
    }
  };

  const handleCopyPreviewText = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Clipboard write may fail in restricted contexts
    }
  };

  const IconComponent = tool.icon;
  const MEMORY_HEAVY_TOOLS = ['pdf-to-word', 'word-to-pdf', 'ocr-text', 'compress-pdf'];
  const isHeavyTool = MEMORY_HEAVY_TOOLS.includes(tool.id);
  const maxAllowedBytes = isHeavyTool ? 25 * 1024 * 1024 : 50 * 1024 * 1024;
  const maxAllowedMb = isHeavyTool ? 25 : 50;
  const hasLargeFileWarning = files.some((file) => file.size > maxAllowedBytes);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 sm:mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Tools
      </button>

      {/* Tool Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className={`w-12 h-12 rounded-2xl ${tool.bgLight} ${tool.color} flex items-center justify-center shrink-0`}>
          <IconComponent className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{tool.title}</h1>
          <p className="text-sm text-slate-600 mt-0.5">{tool.description}</p>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">Action Failed</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Main Workspace Card */}
      {!result ? (
        <div className="space-y-6">
          <Dropzone
            files={files}
            setFiles={setFiles}
            accept={tool.accept}
            multiple={tool.multiple}
            enableCamera={Boolean(tool.isScanner)}
            maxSizeMB={maxAllowedMb}
          />

          {/* Split PDF Page Range Input */}
          {tool.requiresPageRange && files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Pages to Extract
              </label>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="e.g. 1-3, 5, 8-10"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition"
              />
              <p className="text-xs text-slate-500 mt-2">
                Specify single pages separated by commas or page ranges with a hyphen.
              </p>
            </div>
          )}

          {/* Password Input */}
          {tool.requiresPassword && files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                {tool.passwordLabel || 'PDF Password'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 pl-4 pr-12 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* Scan Settings */}
          {tool.isScanner && files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Scan Filter
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'magic', label: 'Magic Color' },
                    { id: 'bw', label: 'B&W Document' },
                    { id: 'original', label: 'Original' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setScanMode(option.id)}
                      className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border active:scale-[0.98] transition-transform duration-150 ${
                        scanMode === option.id
                          ? 'bg-sky-50 border-sky-500 text-sky-700 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autoCrop}
                  onChange={(e) => setAutoCrop(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span className="text-sm font-medium text-slate-700">
                  Auto-Detect &amp; Straighten Document Edges
                </span>
              </label>
            </div>
          )}

          {/* Tiered File Size Warning */}
          {hasLargeFileWarning && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-900">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm leading-relaxed">
                <strong>Large file (&gt;{maxAllowedMb} MB):</strong> This tool enforces a {maxAllowedMb} MB limit per file (and 50 pages max for PDFs) on the cloud server.
              </p>
            </div>
          )}

          {/* Action Button */}
          {files.length > 0 && (
            <div className="sticky bottom-0 z-20 bg-slate-50/95 border-t border-slate-200 sm:border-t-0 sm:bg-transparent -mx-4 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:mx-0 sm:px-0 sm:py-0 sm:pt-2 sm:pb-0 flex flex-col items-center gap-2">
              {loading && isSlowRequest && (
                <p className="text-xs text-slate-600 text-center">
                  Waking up cloud processing server (~30–45s on first request)...
                </p>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={handleConvert}
                className="w-full sm:w-auto min-w-[240px] min-h-[48px] inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold whitespace-normal text-center leading-snug py-3 px-4 sm:px-8 rounded-xl shadow-md active:scale-[0.98] transition-transform duration-150"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    <span>
                      {isSlowRequest
                        ? 'Waking Server (~40s)...'
                        : uploadProgress < 100
                        ? `Uploading (${uploadProgress}%)...`
                        : 'Processing Document...'}
                    </span>
                  </>
                ) : (
                  tool.buttonText
                )}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Success State */
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Your File is Ready!</h2>
          <p className="text-sm text-slate-600 mt-1.5">
            Your file <span className="font-semibold text-slate-800">{result.filename}</span> is ready to download.
          </p>

          {typeof result.inputSize === 'number' && typeof result.outputSize === 'number' && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700">
              <span>
                Original: <strong className="text-slate-900">{formatFileSize(result.inputSize)}</strong>
              </span>
              <span className="text-slate-400">→</span>
              <span>
                Output: <strong className="text-slate-900">{formatFileSize(result.outputSize)}</strong>
              </span>
              {result.inputSize > 0 && result.outputSize < result.inputSize && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold text-xs">
                  {Math.round(((result.inputSize - result.outputSize) / result.inputSize) * 100)}% smaller
                </span>
              )}
            </div>
          )}

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => triggerBrowserDownload(result.downloadUrl, result.filename)}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-xl shadow-sm active:scale-[0.98] transition-transform duration-150"
            >
              <Download className="w-4 h-4" />
              Download File
            </button>

            <button
              type="button"
              onClick={handleTogglePreview}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold px-6 py-3 rounded-xl shadow-sm active:scale-[0.98] transition-transform duration-150"
            >
              {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showPreview ? 'Hide Preview' : 'Preview'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-6 py-3 rounded-xl active:scale-[0.98] transition-transform duration-150"
            >
              <RotateCcw className="w-4 h-4" />
              Convert Another
            </button>
          </div>

          {showPreview && (
            <>
              {result.filename.toLowerCase().endsWith('.pdf') && !Capacitor.isNativePlatform() && (
                <iframe
                  src={result.downloadUrl}
                  title="PDF Preview"
                  className="w-full h-[500px] rounded-xl border border-slate-200 mt-6 bg-slate-100"
                />
              )}

              {result.filename.toLowerCase().endsWith('.txt') && (
                <div className="mt-6 text-left bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Extracted Text Preview
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPreviewText}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition"
                    >
                      {copiedText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Text
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap font-mono text-sm text-slate-800">
                    {previewText || 'No text detected.'}
                  </pre>
                </div>
              )}

              {result.filename.toLowerCase().endsWith('.docx') && (
                <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-800">
                  Word (.docx) files cannot be previewed directly in the browser. Click &apos;Download File&apos; to open it in Microsoft Word or Google Docs.
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
