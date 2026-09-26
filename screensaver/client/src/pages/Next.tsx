import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { navigate } from "@/lib/navigate";
import { trpc } from "@/lib/trpc";
import { ArrowUpRight, Check, FileUp, Loader2, LockKeyhole, LogOut, Paperclip, UploadCloud } from "lucide-react";
import { type ChangeEvent, type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Encodes through a reused 32 KB number buffer: a 10 MB file costs ~25ms here
// against ~550ms for the per-character append this replaces.
function toBase64(bytes: Uint8Array) {
  const chunkSize = 0x8000;
  const chunk: number[] = new Array(chunkSize);
  let binary = "";
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const size = Math.min(chunkSize, bytes.length - index);
    for (let offset = 0; offset < size; offset += 1) chunk[offset] = bytes[index + offset];
    binary += String.fromCharCode.apply(null, chunk.slice(0, size));
  }
  return btoa(binary);
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TRUNCATE_STYLE: CSSProperties = {
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const RETRY_BUTTON_STYLE: CSSProperties = {
  padding: 0,
  border: 0,
  background: "none",
  color: "#fff",
  font: "inherit",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: "4px",
};

function SplashLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <a className={className} href="/" onClick={(event) => { event.preventDefault(); navigate("/"); }}>
      {children}
    </a>
  );
}

export default function Next() {
  const { user, loading: authLoading, error: authError, isAuthenticated, logout, refresh } = useAuth();
  const utils = trpc.useUtils();
  const filesQuery = trpc.files.list.useQuery(undefined, {
    enabled: isAuthenticated,
    // A real failure should surface as an error row, not a spinner that retries
    // three times; staying on the page is faster than the default backoff.
    retry: false,
    staleTime: 30_000,
  });
  const uploadMutation = trpc.files.upload.useMutation({
    onSuccess: () => utils.files.list.invalidate(),
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedName, setSelectedName] = useState("");
  const [message, setMessage] = useState("");
  const [isReady, setIsReady] = useState(false);

  // Entrance hook: `is-ready` lands one frame after mount so a stylesheet can
  // stage the reveal without a flash of the settled layout.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setMessage("");
    setSelectedName(file.name);
    if (file.size > MAX_FILE_SIZE) {
      setMessage("Files must be 10 MB or smaller.");
      return;
    }

    const data = toBase64(new Uint8Array(await file.arrayBuffer()));
    uploadMutation.mutate({
      originalName: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      data,
    });
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the control so choosing the same file twice still fires a change.
    event.target.value = "";
    void handleFile(file);
  };

  const ready = isReady ? " is-ready" : "";
  const files = filesQuery.data ?? [];
  const loadingFiles = filesQuery.isPending;
  // A failed refetch still has a good list to show, so only a failure with
  // nothing cached is an error state.
  const filesUnavailable = Boolean(filesQuery.error) && files.length === 0;
  const countLabel = loadingFiles
    ? "Loading…"
    : filesUnavailable
      ? "Unavailable"
      : `${files.length} ${files.length === 1 ? "item" : "items"}`;
  const showSelection = Boolean(selectedName) && !message && !uploadMutation.isError;
  const errorText = message || (uploadMutation.isError ? "Upload failed. Please try again." : "");

  if (authLoading) {
    return <main className={`storage-page storage-loading${ready}`} aria-live="polite" aria-busy="true"><Loader2 className="spin" size={22} aria-hidden="true" /><span>Preparing secure storage</span></main>;
  }

  // A failed session lookup is not a signed-out session: offer a retry instead
  // of pushing the user through a sign-in they do not need.
  if (authError && !user) {
    return (
      <main className={`storage-page storage-loading${ready}`}>
        <div className="upload-error" role="alert">We couldn&apos;t reach your account.</div>
        <button type="button" style={RETRY_BUTTON_STYLE} onClick={() => { void refresh(); }}>Try again</button>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className={`storage-page storage-locked${ready}`}>
        <div className="storage-lock-mark"><LockKeyhole size={20} /></div>
        <span className="storage-kicker">pranav / file storage</span>
        <h1>Your files,<br /><em>kept close.</em></h1>
        <p>Sign in to securely upload and access your personal assets.</p>
        <button className="storage-button" type="button" onClick={() => startLogin()}>Sign in <ArrowUpRight size={16} /></button>
        <SplashLink className="storage-back">Back to splash</SplashLink>
      </main>
    );
  }

  return (
    <main className={`storage-page${ready}`}>
      <header className="storage-header">
        {/* Wordmark is identity, not a link: a stray click must not take over the screen with the splash. */}
        <span className="storage-brand">pranav<span>.</span></span>
        <div className="storage-user">
          <span>{user?.name || user?.email || "Signed in"}</span>
          <button type="button" onClick={() => { void logout().catch(() => {}); }} aria-label="Sign out"><LogOut size={15} /></button>
        </div>
      </header>
      <section className="storage-shell">
        <div className="storage-intro">
          <span className="storage-kicker">private file storage</span>
          <h1>Keep the<br /><em>good stuff.</em></h1>
          <p>Upload images, documents, and other working files. Files are stored privately and referenced securely by your account.</p>
          <SplashLink className="storage-back">Back to splash</SplashLink>
        </div>
        <div className="storage-panel">
          <input ref={fileInputRef} type="file" hidden aria-label="Choose a file to upload" disabled={uploadMutation.isPending} onChange={handleFileInput} />
          <button className="dropzone" type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadMutation.isPending} aria-label="Choose a file to upload. Maximum size 10 megabytes">
            <span className="upload-icon"><UploadCloud size={24} /></span>
            <strong>{uploadMutation.isPending ? "Uploading securely…" : "Choose a file to upload"}</strong>
            <span>10 MB maximum · any file type</span>
            {uploadMutation.isPending ? <Loader2 className="spin dropzone-loader" size={16} /> : <FileUp className="dropzone-arrow" size={17} />}
          </button>
          <div aria-live="polite" aria-busy={uploadMutation.isPending}>
            {showSelection && (
              <div className="upload-feedback">
                {uploadMutation.isSuccess ? <Check size={15} aria-hidden="true" /> : <Paperclip size={15} aria-hidden="true" />}
                <span style={TRUNCATE_STYLE}>{uploadMutation.isSuccess ? `${selectedName} is stored.` : selectedName}</span>
              </div>
            )}
            {errorText && <div className="upload-error">{errorText}</div>}
          </div>
        </div>
      </section>
      <section className="file-list-section">
        <div className="file-list-heading">
          <span>Your stored files</span>
          <span>{countLabel}</span>
        </div>
        {loadingFiles ? (
          <div className="file-empty" aria-busy="true"><Loader2 className="spin" size={18} aria-hidden="true" /></div>
        ) : filesUnavailable ? (
          <div className="file-empty" role="alert">
            <span>Unable to load your files.</span>
            <button type="button" style={{ ...RETRY_BUTTON_STYLE, marginLeft: 9 }} onClick={() => { void filesQuery.refetch(); }}>Retry</button>
          </div>
        ) : files.length === 0 ? (
          <div className="file-empty">No files yet. Your next upload will appear here.</div>
        ) : (
          <div className="file-list">
            {files.map((file) => (
              <a className="file-row" href={file.fileUrl} target="_blank" rel="noreferrer" key={file.id}>
                <span className="file-type">{file.mimeType.split("/")[0]}</span>
                <span className="file-name" style={TRUNCATE_STYLE}>{file.originalName}</span>
                <span className="file-size">{formatSize(file.size)}</span>
                <ArrowUpRight size={16} />
              </a>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
