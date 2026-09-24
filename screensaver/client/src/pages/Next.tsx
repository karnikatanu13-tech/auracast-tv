import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { ArrowUpRight, Check, FileUp, Loader2, LockKeyhole, LogOut, Paperclip, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";

function toBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    for (let offset = 0; offset < chunk.length; offset += 1) {
      binary += String.fromCharCode(chunk[offset]);
    }
  }
  return btoa(binary);
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Next() {
  const { user, loading: authLoading, isAuthenticated, logout } = useAuth();
  const utils = trpc.useUtils();
  const filesQuery = trpc.files.list.useQuery(undefined, { enabled: isAuthenticated });
  const uploadMutation = trpc.files.upload.useMutation({
    onSuccess: () => utils.files.list.invalidate(),
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedName, setSelectedName] = useState("");
  const [message, setMessage] = useState("");

  const handleFile = async (file?: File) => {
    if (!file) return;
    setMessage("");
    setSelectedName(file.name);
    if (file.size > 10 * 1024 * 1024) {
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

  if (authLoading) {
    return <main className="storage-page storage-loading" aria-live="polite" aria-busy="true"><Loader2 className="spin" size={22} aria-hidden="true" /><span>Preparing secure storage</span></main>;
  }

  if (!isAuthenticated) {
    return (
      <main className="storage-page storage-locked">
        <div className="storage-lock-mark"><LockKeyhole size={20} /></div>
        <span className="storage-kicker">pranav / file storage</span>
        <h1>Your files,<br /><em>kept close.</em></h1>
        <p>Sign in to securely upload and access your personal assets.</p>
        <button className="storage-button" type="button" onClick={() => startLogin()}>Sign in <ArrowUpRight size={16} /></button>
        <a className="storage-back" href="/">Back to splash</a>
      </main>
    );
  }

  return (
    <main className="storage-page">
      <header className="storage-header">
        <a className="storage-brand" href="/">pranav<span>.</span></a>
        <div className="storage-user"><span>{user?.name || user?.email || "Signed in"}</span><button type="button" onClick={() => logout()} aria-label="Sign out"><LogOut size={15} /></button></div>
      </header>
      <section className="storage-shell">
        <div className="storage-intro"><span className="storage-kicker">private file storage</span><h1>Keep the<br /><em>good stuff.</em></h1><p>Upload images, documents, and other working files. Files are stored privately and referenced securely by your account.</p></div>
        <div className="storage-panel">
          <input ref={fileInputRef} type="file" hidden aria-label="Choose a file to upload" disabled={uploadMutation.isPending} onChange={(event) => handleFile(event.target.files?.[0])} />
          <button className="dropzone" type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadMutation.isPending} aria-label="Choose a file to upload. Maximum size 10 megabytes">
            <span className="upload-icon"><UploadCloud size={24} /></span>
            <strong>{uploadMutation.isPending ? "Uploading securely…" : "Choose a file to upload"}</strong>
            <span>10 MB maximum · any file type</span>
            {uploadMutation.isPending ? <Loader2 className="spin dropzone-loader" size={16} /> : <FileUp className="dropzone-arrow" size={17} />}
          </button>
          {selectedName && <div className="upload-feedback" aria-live="polite">{uploadMutation.isSuccess ? <Check size={15} aria-hidden="true" /> : <Paperclip size={15} aria-hidden="true" />}<span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{message || (uploadMutation.isSuccess ? `${selectedName} is stored.` : selectedName)}</span></div>}
          {uploadMutation.error && <div className="upload-error" role="alert">Upload failed. Please try again.</div>}
        </div>
      </section>
      <section className="file-list-section"><div className="file-list-heading"><span>Your stored files</span><span>{filesQuery.data?.length ?? 0} items</span></div>{filesQuery.isLoading ? <div className="file-empty"><Loader2 className="spin" size={18} /></div> : filesQuery.data?.length ? <div className="file-list">{filesQuery.data.map((file) => <a className="file-row" href={file.fileUrl} target="_blank" rel="noreferrer" key={file.id}><span className="file-type">{file.mimeType.split("/")[0]}</span><span className="file-name" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.originalName}</span><span className="file-size">{formatSize(file.size)}</span><ArrowUpRight size={16} /></a>)}</div> : <div className="file-empty">No files yet. Your next upload will appear here.</div>}</section>
    </main>
  );
}
