import { useEffect, useState } from "react";
import {
  User,
  Mail,
  Calendar,
  Clock,
  Shield,
  Key,
  Award,
  Activity,
  LogOut,
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

interface UserKey {
  id: string;
  key: string;
  duration: string;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  revoked_at: string | null;
}

interface UserSession {
  id: string;
  created_at: string;
  ip_address: string;
  user_agent: string;
  is_valid: boolean;
  expires_at: string;
}

export default function ProfilePage() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [userKey, setUserKey] = useState<UserKey | null>(null);
  const [lastSession, setLastSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState<string>("");

  useEffect(() => {
    const fetchUserData = async () => {
      if (!user) return;

      setLoading(true);

      // Fetch user's active key
      const { data: keys } = await supabase
        .from("api_keys")
        .select("id, key, duration, expires_at, is_active, created_at, revoked_at")
        .or(`user_id.eq.${user.id},assigned_email.eq.${user.email}`)
        .is("deleted_at", null)
        .eq("is_active", true)
        .maybeSingle();

      if (keys) {
        setUserKey(keys as UserKey);
      }

      // Fetch last session
      const { data: sessions } = await supabase
        .from("user_sessions")
        .select("id, created_at, ip_address, user_agent, is_valid, expires_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (sessions && sessions.length > 0) {
        setLastSession(sessions[0] as UserSession);
      }

      setLoading(false);
    };

    fetchUserData();
  }, [user, user?.email, user?.id]);

  // Calculate time remaining for key expiration
  useEffect(() => {
    if (!userKey?.expires_at) {
      setTimeRemaining("Lifetime");
      return;
    }

    const updateRemaining = () => {
      const now = new Date();
      const expiry = new Date(userKey.expires_at!);
      const diff = expiry.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeRemaining("Expired");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m`);
      } else {
        setTimeRemaining(`${minutes}m`);
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 60000);
    return () => clearInterval(interval);
  }, [userKey?.expires_at]);

  const getKeyStatus = () => {
    if (!userKey) return { status: "none", color: "gray", label: "No Key Assigned" };
    if (userKey.revoked_at) return { status: "revoked", color: "red", label: "Revoked" };
    if (!userKey.is_active) return { status: "inactive", color: "yellow", label: "Inactive" };
    if (userKey.expires_at && new Date(userKey.expires_at) < new Date()) {
      return { status: "expired", color: "orange", label: "Expired" };
    }
    return { status: "active", color: "green", label: "Active" };
  };

  const getAccountStatus = () => {
    if (!profile) return { color: "gray", label: "Unknown" };
    if (!profile.is_active) return { color: "red", label: "Inactive" };
    if (profile.role === "ceo") return { color: "purple", label: "CEO Account" };
    return { color: "green", label: "Active" };
  };

  const maskKey = (key: string) => {
    if (!key) return "";
    return `${key.substring(0, 8)}${"*".repeat(24)}${key.substring(key.length - 4)}`;
  };

  const keyStatus = getKeyStatus();
  const accountStatus = getAccountStatus();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-white/10 bg-black/50 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a
              href="#dashboard"
              className="flex items-center gap-2 text-white/60 hover:text-white transition-colors"
            >
              <ArrowLeft size={18} />
              <span className="text-sm">Back to Dashboard</span>
            </a>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors text-sm"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-white/40" />
          </div>
        ) : (
          <>
            {/* Profile Header */}
            <div className="flex items-center gap-6 mb-8">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center border border-white/10">
                <User size={36} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">
                  {profile?.username || profile?.email?.split("@")[0] || "User"}
                </h1>
                <p className="text-white/50 text-sm mt-1">{profile?.email}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      profile?.role === "ceo"
                        ? "bg-purple-500/20 text-purple-400"
                        : profile?.role === "admin"
                        ? "bg-blue-500/20 text-blue-400"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {profile?.role?.toUpperCase()}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      accountStatus.color === "green"
                        ? "bg-green-500/20 text-green-400"
                        : accountStatus.color === "red"
                        ? "bg-red-500/20 text-red-400"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {accountStatus.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Account Info Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <User size={18} className="text-white/40" />
                  <h2 className="font-semibold">Account Information</h2>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">User ID</span>
                    <span className="font-mono text-xs text-white/80">{user?.id}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Email</span>
                    <span className="text-sm">{profile?.email}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Username</span>
                    <span className="text-sm">{profile?.username || "Not set"}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Account Created</span>
                    <span className="text-sm">
                      {profile?.created_at
                        ? new Date(profile.created_at).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-white/50 text-sm">Last Login</span>
                    <span className="text-sm">
                      {profile?.last_login_at
                        ? new Date(profile.last_login_at).toLocaleString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Subscription Info Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Award size={18} className="text-white/40" />
                  <h2 className="font-semibold">Subscription & Plan</h2>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Plan</span>
                    <span
                      className={`px-3 py-1 rounded-lg text-sm font-medium ${
                        userKey?.is_active && !userKey?.revoked_at
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-white/10 text-white/60"
                      }`}
                    >
                      {userKey?.is_active && !userKey?.revoked_at
                        ? userKey?.duration?.charAt(0).toUpperCase() + userKey?.duration?.slice(1).replace("_", " ") || "Premium"
                        : "Free"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Role</span>
                    <span className="text-sm capitalize">{profile?.role}</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-white/50 text-sm">Account Status</span>
                    <div className="flex items-center gap-2">
                      {profile?.is_active ? (
                        <CheckCircle size={14} className="text-green-400" />
                      ) : (
                        <XCircle size={14} className="text-red-400" />
                      )}
                      <span className="text-sm">{accountStatus.label}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-white/50 text-sm">Session Expires</span>
                    <span className="text-sm">
                      {profile?.session_expires_at
                        ? new Date(profile.session_expires_at).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              {/* License/Key Info Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Key size={18} className="text-white/40" />
                  <h2 className="font-semibold">License Key</h2>
                </div>
                {userKey ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Key</span>
                      <span className="font-mono text-xs bg-white/5 px-2 py-1 rounded">
                        {maskKey(userKey.key)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Duration</span>
                      <span className="text-sm capitalize">
                        {userKey.duration?.replace("_", " ") || "N/A"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Activated</span>
                      <span className="text-sm">
                        {new Date(userKey.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Expires</span>
                      <span className="text-sm">
                        {userKey.expires_at
                          ? new Date(userKey.expires_at).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "Lifetime"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Time Remaining</span>
                      <span
                        className={`text-sm font-medium ${
                          timeRemaining === "Expired"
                            ? "text-red-400"
                            : timeRemaining === "Lifetime"
                            ? "text-green-400"
                            : "text-white"
                        }`}
                      >
                        {timeRemaining}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-white/50 text-sm">Status</span>
                      <div className="flex items-center gap-2">
                        {keyStatus.status === "active" ? (
                          <CheckCircle size={14} className="text-green-400" />
                        ) : keyStatus.status === "expired" ? (
                          <AlertCircle size={14} className="text-orange-400" />
                        ) : (
                          <XCircle size={14} className="text-red-400" />
                        )}
                        <span
                          className={`text-sm ${
                            keyStatus.color === "green"
                              ? "text-green-400"
                              : keyStatus.color === "orange"
                              ? "text-orange-400"
                              : keyStatus.color === "red"
                              ? "text-red-400"
                              : "text-white/60"
                          }`}
                        >
                          {keyStatus.label}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Key size={32} className="mx-auto text-white/20 mb-3" />
                    <p className="text-white/40 text-sm">No license key assigned</p>
                    <p className="text-white/30 text-xs mt-1">
                      Contact an administrator to get access
                    </p>
                  </div>
                )}
              </div>

              {/* Session Info Card */}
              <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Activity size={18} className="text-white/40" />
                  <h2 className="font-semibold">Current Session</h2>
                </div>
                {lastSession ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">IP Address</span>
                      <span className="font-mono text-sm">{lastSession.ip_address || "Unknown"}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Started</span>
                      <span className="text-sm">
                        {new Date(lastSession.created_at).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/5">
                      <span className="text-white/50 text-sm">Session Valid</span>
                      <div className="flex items-center gap-2">
                        {lastSession.is_valid ? (
                          <CheckCircle size={14} className="text-green-400" />
                        ) : (
                          <XCircle size={14} className="text-red-400" />
                        )}
                        <span className="text-sm">{lastSession.is_valid ? "Yes" : "No"}</span>
                      </div>
                    </div>
                    <div className="py-2">
                      <div className="text-white/50 text-sm mb-2">User Agent</div>
                      <div className="text-xs text-white/40 font-mono break-all bg-white/5 p-2 rounded">
                        {lastSession.user_agent || "Unknown"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Activity size={32} className="mx-auto text-white/20 mb-3" />
                    <p className="text-white/40 text-sm">No session data available</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
