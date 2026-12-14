import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, File as FileIcon, X, ArrowUp, ArrowDown, Plus, Camera, Eye } from 'lucide-react';

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function Dropzone({ files, setFiles, accept, multiple, enableCamera = false }) {
  const inputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewState, setPreviewState] = useState(null);

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const openFilePreview = (file) => {
    setPreviewState((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return { file, url: URL.createObjectURL(file) };
    });
  };

  const closeFilePreview = () => {
    setPreviewState((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const startLongPress = (file) => {
    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      openFilePreview(file);
    }, 450);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleIncomingFiles = (fileList) => {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;

    if (multiple) {
      setFiles((prev) => [...prev, ...incoming]);
    } else {
      setFiles([incoming[0]]);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleIncomingFiles(e.dataTransfer.files);
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const moveFile = (index, direction) => {
    setFiles((prev) => {
      const updated = [...prev];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
      return updated;
    });
  };

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleIncomingFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {enableCamera && (
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleIncomingFiles(e.target.files);
            e.target.value = '';
          }}
        />
      )}

      {files.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center transition-all ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70 scale-[1.01]'
              : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/80'
          }`}
        >
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UploadCloud className="w-7 h-7" />
          </div>
          <p className="text-lg font-semibold text-slate-800">
            Click to select {multiple ? 'files' : 'a file'} or drag & drop here
          </p>
          <p className="text-sm text-slate-500 mt-1.5">
            Accepted formats: <span className="font-medium text-slate-700">{accept.split(',').filter(s => s.startsWith('.')).join(', ')}</span> (Max 50 MB)
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-6 py-2.5 rounded-xl shadow-sm active:scale-[0.98] transition-transform duration-150"
            >
              Select {multiple ? 'Files' : 'File'}
            </button>
            {enableCamera && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cameraInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-medium px-5 py-2.5 rounded-xl shadow-sm active:scale-[0.98] transition-transform duration-150"
              >
                <Camera className="w-4 h-4" />
                Take Photo (Camera)
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100">
            <span className="text-sm font-semibold text-slate-700">
              Selected {files.length} {files.length === 1 ? 'file' : 'files'}
              {multiple && files.length > 1 && (
                <span className="text-xs font-normal text-slate-500 ml-2">
                  (Use arrows to reorder)
                </span>
              )}
            </span>
            {multiple && (
              <div className="flex flex-wrap items-center gap-2">
                {enableCamera && (
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-semibold text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-3.5 py-2 rounded-lg active:scale-[0.98] transition-transform duration-150"
                  >
                    <Camera className="w-4 h-4" />
                    Take Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-2 rounded-lg active:scale-[0.98] transition-transform duration-150"
                >
                  <Plus className="w-4 h-4" />
                  Add More
                </button>
              </div>
            )}
          </div>

          <ul className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                onTouchStart={() => startLongPress(file)}
                onTouchEnd={clearLongPress}
                onTouchMove={clearLongPress}
                onMouseDown={() => startLongPress(file)}
                onMouseUp={clearLongPress}
                onMouseLeave={clearLongPress}
                onContextMenu={(e) => e.preventDefault()}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 select-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-indigo-600">
                    <FileIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                    <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openFilePreview(file)}
                    title="Preview file"
                    aria-label="Preview file"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50 active:scale-[0.95] transition-transform duration-150"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {multiple && files.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveFile(idx, -1)}
                        title="Move Up"
                        aria-label="Move Up"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 disabled:opacity-30 active:scale-[0.95] transition-transform duration-150"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === files.length - 1}
                        onClick={() => moveFile(idx, 1)}
                        title="Move Down"
                        aria-label="Move Down"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 disabled:opacity-30 active:scale-[0.95] transition-transform duration-150"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    title="Remove file"
                    aria-label="Remove file"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 active:scale-[0.95] transition-transform duration-150"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {previewState && (
        <div
          onClick={closeFilePreview}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {previewState.file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatBytes(previewState.file.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFilePreview}
                aria-label="Close preview"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center">
              {previewState.file.type.startsWith('image/') ||
              /\.(png|jpe?g|webp|gif)$/i.test(previewState.file.name) ? (
                <img
                  src={previewState.url}
                  alt={previewState.file.name}
                  className="max-h-[75vh] w-auto object-contain rounded-lg"
                />
              ) : previewState.file.type === 'application/pdf' ||
                /\.pdf$/i.test(previewState.file.name) ? (
                <iframe
                  src={previewState.url}
                  title={previewState.file.name}
                  className="w-full h-[75vh] bg-white rounded-lg"
                />
              ) : (
                <div className="py-8 text-center text-sm text-slate-600">
                  <p className="font-semibold text-slate-800">{previewState.file.name}</p>
                  <p className="mt-1">
                    Type: {previewState.file.type || 'Unknown'} &bull; Size:{' '}
                    {formatBytes(previewState.file.size)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
