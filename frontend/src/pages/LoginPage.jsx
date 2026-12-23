import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Brand from "../components/public/Brand";

/* MUST stay outside the page component so inputs keep focus between renders */
function Field({ id, label, type = "text", value, onChange, placeholder, autoComplete, right }) {
  return (
    <div>
      <label htmlFor={id} className="pub-label">{label}</label>
      <div className="relative">
        <input
          id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder} autoComplete={autoComplete} required
          className={`pub-input ${right ? "pr-12" : ""}`}
        />
        {right}
      </div>
    </div>
  );
}

const PORTALS = [
  { key: "admin", label: "Admin Portal" },
  { key: "student", label: "Student Portal" },
];

function Choice({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 rounded border border-line bg-paper p-1">
      {options.map((o) => (
        <button
          key={o.key} type="button" onClick={() => onChange(o.key)} aria-pressed={value === o.key}
          className={`min-h-[40px] rounded text-sm font-semibold transition-colors duration-300 ${
            value === o.key ? "bg-navy-900 text-white" : "text-muted hover:text-navy-900"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SubmitButton({ loading, busyText, children }) {
  return (
    <button type="submit" disabled={loading} className="pub-btn-navy w-full">
      {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> {busyText}</> : children}
    </button>
  );
}

export default function LoginPage() {
  const { login, register, clearError, isAuthenticated, loading, error } = useAuth();
  const [params] = useSearchParams();

  const [role, setRole] = useState(params.get("role") === "student" ? "student" : "admin");
  const [studentTab, setStudentTab] = useState(params.get("tab") === "register" ? "register" : "login");

  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [stuEmail, setStuEmail] = useState("");
  const [stuPassword, setStuPassword] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [regError, setRegError] = useState(null);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const switchTo = (setter) => (key) => {
    setter(key);
    setRegError(null);
    clearError();
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    await login(adminEmail, adminPassword, "admin");
  };

  const handleStudentLogin = async (e) => {
    e.preventDefault();
    await login(stuEmail, stuPassword, "student");
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegError(null);
    if (regPassword !== regConfirm) { setRegError("Passwords do not match."); return; }
    if (regPassword.length < 8) { setRegError("Password must be at least 8 characters."); return; }
    await register({ fullName: regName, email: regEmail, password: regPassword });
  };

  const registering = role === "student" && studentTab === "register";
  const message = (registering && regError) || error;

  const passwordToggle = (
    <button
      type="button" onClick={() => setShowPwd((s) => !s)}
      aria-label={showPwd ? "Hide password" : "Show password"}
      className="absolute right-0 top-0 flex h-full w-11 items-center justify-center rounded text-muted hover:text-navy-900"
    >
      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );

  return (
    <div className="public grid lg:grid-cols-2">
      <aside className="on-dark relative isolate hidden flex-col justify-end overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <img src="/images/hero-open-book.webp" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-navy-950 via-navy-950/40 to-navy-950/10" />
        <p className="eyebrow">Campus service requests</p>
        <p className="mt-3 max-w-md font-display text-4xl font-bold leading-tight">
          Submit, track and process requests in one place.
        </p>
      </aside>

      <main className="flex flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8"><Brand /></div>

          <Choice label="Portal" options={PORTALS} value={role} onChange={switchTo(setRole)} />

          <h1 className="h-section mt-8">
            {role === "admin" ? <>Administrator <em>sign in</em></> : registering ? <>Create your <em>account</em></> : <>Student <em>sign in</em></>}
          </h1>
          <p className="mb-6 mt-1 text-sm text-muted">
            {role === "admin" ? "Process and monitor service requests." : "Submit and track your service requests."}
          </p>

          {role === "student" && (
            <div className="mb-6">
              <Choice
                label="Student account"
                options={[{ key: "login", label: "Sign In" }, { key: "register", label: "Sign Up" }]}
                value={studentTab} onChange={switchTo(setStudentTab)}
              />
            </div>
          )}

          {message && <div role="alert" className="pub-error">{message}</div>}

          {role === "admin" && (
            <form onSubmit={handleAdminLogin} className="space-y-5">
              <Field id="admin-email" label="Email address" type="email" autoComplete="username"
                value={adminEmail} onChange={setAdminEmail} placeholder="you@example.com" />
              <Field id="admin-password" label="Password" type="password" autoComplete="current-password"
                value={adminPassword} onChange={setAdminPassword} />
              <SubmitButton loading={loading} busyText="Signing in…">Sign In as Admin</SubmitButton>
            </form>
          )}

          {role === "student" && studentTab === "login" && (
            <form onSubmit={handleStudentLogin} className="space-y-5">
              <Field id="student-email" label="Email address" type="email" autoComplete="username"
                value={stuEmail} onChange={setStuEmail} placeholder="you@example.com" />
              <Field id="student-password" label="Password" type="password" autoComplete="current-password"
                value={stuPassword} onChange={setStuPassword} />
              <SubmitButton loading={loading} busyText="Signing in…">Sign In as Student</SubmitButton>
            </form>
          )}

          {registering && (
            <form onSubmit={handleRegister} className="space-y-4">
              <Field id="reg-name" label="Full name" autoComplete="name" value={regName} onChange={setRegName} />
              <Field id="reg-email" label="Email address" type="email" autoComplete="email"
                value={regEmail} onChange={setRegEmail} placeholder="you@example.com" />
              <Field id="reg-password" label="Password" type={showPwd ? "text" : "password"} autoComplete="new-password"
                value={regPassword} onChange={setRegPassword} right={passwordToggle} />
              <Field id="reg-confirm" label="Confirm password" type={showPwd ? "text" : "password"} autoComplete="new-password"
                value={regConfirm} onChange={setRegConfirm} />
              <p className="text-xs text-muted">At least 8 characters, with an uppercase letter, a lowercase letter and a digit.</p>
              <SubmitButton loading={loading} busyText="Creating account…">Create Student Account</SubmitButton>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
