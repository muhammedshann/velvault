import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE, authApi, checkoutApi, downloadApi } from "../lib/api.js";
import { formatSize } from "../lib/products.js";
import { useConfirm } from "../context/ConfirmContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Reconnecting from "../components/Reconnecting.jsx";

export default function Account() {
  const { user, loading, offline, isAuthenticated, logout, refreshUser, refreshOwnership } =
    useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const navigate = useNavigate();
  const [library, setLibrary] = useState(null);
  const [dlError, setDlError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [name, setName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [avatarBust, setAvatarBust] = useState(0);

  useEffect(() => {
    if (user) setName(user.full_name || "");
  }, [user]);

  const saveName = async () => {
    setProfileMsg("");
    setSavingProfile(true);
    try {
      await authApi.updateProfile({ full_name: name });
      await refreshUser();
      setProfileMsg("Saved.");
    } catch (e) {
      setProfileMsg(e.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const onAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileMsg("");
    setSavingProfile(true);
    try {
      await authApi.updateProfile({ avatar: file });
      await refreshUser();
      setAvatarBust(Date.now());
      setProfileMsg("Photo updated.");
    } catch (err) {
      setProfileMsg(err.message);
    } finally {
      setSavingProfile(false);
      e.target.value = "";
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    checkoutApi
      .library()
      .then(setLibrary)
      .catch(() => setLibrary([]));
  }, [isAuthenticated]);

  const download = async (fileId) => {
    setDlError("");
    setDownloadingId(fileId);
    try {
      const { download_url } = await downloadApi.getLink(fileId);
      window.location.href = `${API_BASE}${download_url}`;
      toast("Download starting…");
    } catch (e) {
      setDlError(e.message);
      toast(e.message, { type: "error" });
    } finally {
      setDownloadingId(null);
    }
  };

  const removeItem = async (item) => {
    const ok = await confirm({
      title: "Remove from library?",
      message: `Remove "${item.product_title}" from your library? You can buy it again later if you change your mind.`,
      confirmLabel: "Remove",
    });
    if (!ok) return;
    setDlError("");
    setRemovingId(item.id);
    try {
      await checkoutApi.removeFromLibrary(item.id);
      setLibrary((prev) => prev.filter((x) => x.id !== item.id));
      refreshOwnership();
      toast(`Removed “${item.product_title}” from your library`);
    } catch (e) {
      setDlError(e.message);
    } finally {
      setRemovingId(null);
    }
  };

  // Couldn't confirm the session because the server was unreachable — keep
  // quietly retrying instead of assuming the person is logged out.
  useEffect(() => {
    if (!offline) return undefined;
    const id = setInterval(refreshUser, 4000);
    return () => clearInterval(id);
  }, [offline, refreshUser]);

  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center pt-14">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      </div>
    );
  }

  if (offline) return <Reconnecting />;

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const joined = user.date_joined
    ? new Date(user.date_joined).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  const rows = [
    ["Email", user.email],
    ["Name", user.full_name || "—"],
    ["Email verified", user.is_verified ? "Yes" : "No"],
    ["Member since", joined],
  ];

  return (
    <div className="relative min-h-svh pt-14">
      <div
        className="pointer-events-none absolute -top-24 right-[10%] h-[22rem] w-[22rem] rounded-full bg-lilac/60 blur-[120px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
          Your account
        </p>
        <h1 className="display-tight mt-3 text-[clamp(2.4rem,7vw,4.5rem)] uppercase">
          Hi{user.full_name ? `, ${user.full_name.split(" ")[0]}` : " there"}.
        </h1>

        {/* Profile + account details, side by side on desktop */}
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        {/* Profile — photo + name */}
        <div className="rounded-2xl bg-white p-6 shadow-desk sm:p-8">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Your profile
          </p>
          <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-cobalt font-display text-2xl font-bold text-white shadow-soft ring-4 ring-white">
                {user.avatar_url ? (
                  <img
                    src={`${API_BASE}${user.avatar_url}?t=${avatarBust}`}
                    alt="Your profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (user.full_name?.trim()?.[0] || user.email[0]).toUpperCase()
                )}
              </span>
              <label className="glass cursor-pointer rounded-full px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt">
                {savingProfile ? "Saving…" : user.avatar_url ? "Change photo" : "Add photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onAvatar}
                  disabled={savingProfile}
                />
              </label>
            </div>
            <div className="flex-1">
              <label className="block">
                <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
                  Display name
                </span>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="min-w-0 flex-1 rounded-full bg-white px-5 py-3 text-sm text-ink shadow-soft outline-none focus:ring-2 focus:ring-cobalt/25"
                  />
                  <button
                    type="button"
                    onClick={saveName}
                    disabled={savingProfile || name === (user.full_name || "")}
                    className="btn-gradient shrink-0 rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </label>
              {profileMsg && (
                <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-cobalt">
                  {profileMsg}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white shadow-desk">
          <div className="flex items-center gap-1.5 border-b border-ink/5 px-4 py-3">
            <span className="flex gap-1" aria-hidden="true">
              <i className="h-2 w-2 rounded-full bg-coral" />
              <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
              <i className="h-2 w-2 rounded-full bg-mint" />
            </span>
            <span className="font-mono text-[10px] text-ink/40">account.txt</span>
          </div>
          <dl className="divide-y divide-ink/5">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 px-6 py-4">
                <dt className="font-mono text-[10px] uppercase tracking-widest text-ink/45">
                  {label}
                </dt>
                <dd className="text-sm font-bold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full bg-ink px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-float"
          >
            Log out
          </button>
          {user.is_staff && (
            <Link
              to="/admin/dashboard"
              className="glass rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
            >
              Open admin panel →
            </Link>
          )}
        </div>

        {/* My purchases */}
        <div className="mt-12">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            My purchases
          </p>
          <h2 className="display-tight mt-2 text-[clamp(1.8rem,5vw,2.8rem)] uppercase">
            Your library.
          </h2>

          {dlError && (
            <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{dlError}</p>
          )}

          {library === null ? (
            <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-ink/40">
              Loading…
            </p>
          ) : library.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-white p-6 text-center text-sm text-ink/50 shadow-soft">
              Nothing here yet. Files you buy will appear in your library to re-download anytime.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {library.map((item) => {
                const expanded = expandedId === item.id;
                return (
                  <div key={item.id} className="overflow-hidden rounded-2xl bg-white shadow-desk">
                    <div className="flex flex-wrap items-center gap-3 border-b border-ink/5 px-5 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{item.product_title}</p>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
                          Owned · {item.files.length} file{item.files.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : item.id)}
                        aria-expanded={expanded}
                        className="glass rounded-full px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
                      >
                        {expanded ? "Hide" : "View"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item)}
                        disabled={removingId === item.id}
                        className="rounded-full bg-coral/10 px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-coral transition-colors hover:bg-coral/20 disabled:opacity-50"
                      >
                        {removingId === item.id ? "Removing…" : "Delete"}
                      </button>
                    </div>

                    {/* Files are hidden until the buyer clicks "View" */}
                    {expanded &&
                      (item.files.length === 0 ? (
                        <p className="px-5 py-4 font-mono text-[10px] uppercase tracking-widest text-ink/35">
                          Files are being prepared…
                        </p>
                      ) : (
                        <div className="divide-y divide-ink/5">
                          {item.files.map((f) => (
                            <div key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-mono text-[13px] text-ink/75">
                                  {f.filename}
                                </p>
                                <p className="font-mono text-[9px] uppercase tracking-widest text-ink/35">
                                  {formatSize(f.size_bytes)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => download(f.id)}
                                disabled={downloadingId === f.id}
                                className="btn-gradient rounded-full px-5 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-60"
                              >
                                {downloadingId === f.id ? "Preparing…" : "↓ Download"}
                              </button>
                            </div>
                          ))}
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink/35">
            Downloads are private to you — each link is checked and expires in a couple of minutes.
          </p>
        </div>
      </div>
    </div>
  );
}
