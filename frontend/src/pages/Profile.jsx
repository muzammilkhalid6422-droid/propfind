import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { updateProfile } = useAuth();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/me", { signal: controller.signal }).then(({ data }) => {
      setForm({ name: data.name, email: data.email, phone: data.phone || "", currentPassword: "", newPassword: "" });
    }).catch(() => {
      if (!controller.signal.aborted) setNotice({ error: "Could not load your profile." });
    });
    return () => controller.abort();
  }, []);

  const fields = [
    { name: "name", label: "Full name", autoComplete: "name", required: true, maxLength: 100 },
    { name: "email", label: "Email", type: "email", autoComplete: "email", required: true, maxLength: 254 },
    { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", maxLength: 30 },
    { name: "currentPassword", label: "Current password", type: "password", autoComplete: "current-password" },
    { name: "newPassword", label: "New password", type: "password", autoComplete: "new-password", minLength: 6 },
  ];

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const { name, email, phone } = await updateProfile(form);
      setForm({ name, email, phone, currentPassword: "", newPassword: "" });
      setNotice({ text: "Profile saved." });
    } catch (error) {
      setNotice({ error: error.response?.data?.message || "Could not save your profile." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-extrabold mb-5">Profile</h1>
      {notice && <p role="status" className={notice.error ? "mb-4 text-red-700" : "mb-4 text-green-700"}>{notice.error || notice.text}</p>}
      {!form && !notice && <p className="text-gray-500">Loading profile…</p>}
      {form && (
        <form onSubmit={save} className="card p-6 space-y-4">
          {fields.map(({ name, label, ...attributes }) => (
            <label key={name} className="label">
              {label}
              <input {...attributes} name={name} value={form[name]} disabled={saving} className="input mt-1"
                onChange={(event) => setForm({ ...form, [name]: event.target.value })} />
            </label>
          ))}
          <p className="text-sm text-gray-500">Enter your current password to change your email or set a new password.</p>
          <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        </form>
      )}
    </div>
  );
}
