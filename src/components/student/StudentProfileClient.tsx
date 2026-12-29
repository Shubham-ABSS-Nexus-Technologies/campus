"use client";

import React, { useState } from "react";
import Link from "next/link";
import { convertImageToWebp } from "@/lib/image-client";
import {
  Award,
  BookOpen,
  Building2,
  Bus,
  Camera,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileBadge,
  GraduationCap,
  IdCard,
  Library,
  Mail,
  MapPin,
  Phone,
  Printer,
  QrCode,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export interface StudentProfileData {
  fullName: string;
  email: string;
  phone: string;
  twoFactorEnabled: boolean;
  admissionNumber: string;
  rollNumber: number | null;
  admissionDate: string | null;
  dob: string | null;
  gender: string;
  bloodGroup: string;
  address: string;
  photoUrl: string | null;
  maskedAadhaar: string | null;
  status: string;
  classLabel: string;
  academicYear: string;
  classTeacherName: string | null;
  isCollege: boolean;
  schoolName: string;
  schoolLogoUrl: string | null;
  schoolPrimaryColor: string;
  schoolCity: string | null;
  schoolPhone: string | null;
  verifyUrl: string;
  qrImgUrl: string;
  attendanceSummary: { total: number; presentOrLate: number; pct: number };
  pendingFeeAmount: number;
  issuedBooksCount: number;
  certificatesCount: number;
  hostelInfo: { blockName: string; roomNumber: string; bedNumber: string } | null;
  transportInfo: { routeName: string; vehicleNumber: string; stopName: string; pickupTime: string } | null;
  parents: Array<{
    id: string;
    name: string;
    relationship: string;
    isPrimary: boolean;
    phone: string;
    email: string;
  }>;
}

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export function StudentProfileClient({ data }: { data: StudentProfileData }) {
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(data.phone);
  const [address, setAddress] = useState(data.address);
  const [bloodGroup, setBloodGroup] = useState(data.bloodGroup);
  const [photoUrl, setPhotoUrl] = useState<string | null>(data.photoUrl);

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const initials = data.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function handlePhotoUpload(rawFile: File) {
    setUploadingPhoto(true);
    setErrMsg("");
    setMsg("");
    try {
      const file = await convertImageToWebp(rawFile, { maxDimension: 900, quality: 0.85 });
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok || !upData.url) {
        setErrMsg(upData.error ?? "Failed to upload photo.");
        return;
      }

      const saveRes = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoUrl: upData.url }),
      });
      if (!saveRes.ok) {
        const d = await saveRes.json();
        setErrMsg(d.error ?? "Could not save profile photo.");
        return;
      }

      setPhotoUrl(upData.url);
      setMsg("Profile photo updated! Your Digital ID Card also uses this photo now.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, address, bloodGroup }),
      });
      const resData = await res.json();
      if (!res.ok) {
        setErrMsg(resData.error ?? "Failed to update contact details.");
        return;
      }
      setEditing(false);
      setMsg("Profile details updated cleanly.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Title & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Profile &amp; Digital ID</h1>
          <p className="text-sm text-slate-500">
            Verified academic record, guardian contacts, campus status, and scannable Digital ID Card.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={editing ? "outline" : "default"}
            onClick={() => {
              setEditing(!editing);
              setErrMsg("");
              setMsg("");
            }}
          >
            {editing ? (
              <>
                <X className="h-4 w-4" /> Cancel Edit
              </>
            ) : (
              <>
                <Edit3 className="h-4 w-4" /> Edit Contact &amp; Info
              </>
            )}
          </Button>
          <Link
            href="/student/id-card"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 text-red-600" />
            Print ID Card
          </Link>
          <Link
            href="/student/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 text-slate-600" />
            Settings
          </Link>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* Hero Student Banner + Live QR Digital ID */}
      <Card className="overflow-hidden border-slate-200 shadow-sm">
        <div
          className="px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: data.schoolPrimaryColor || "#0f172a" }}
        >
          <div className="flex items-center gap-3">
            {data.schoolLogoUrl && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={data.schoolLogoUrl} alt={data.schoolName} width={48} height={48} loading="lazy" decoding="async" className="h-full w-full rounded-full object-contain" />
              </div>
            )}
            <div>
              <p className="text-sm font-bold tracking-tight">{data.schoolName}</p>
              <p className="text-[11px] text-white/80">
                {data.academicYear} · {data.isCollege ? "Higher-Ed Student Profile" : "School Student Profile"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-white/20 text-white border-white/30">{data.status}</Badge>
            <Badge className="bg-emerald-500/90 text-white border-0">VERIFIED</Badge>
          </div>
        </div>

        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            {/* Avatar + Name + Core Identity */}
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative group">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-slate-100 bg-red-50 text-2xl font-bold text-red-700 shadow-sm">
                  {photoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={photoUrl} alt={data.fullName} width={88} height={88} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <label
                  title="Upload Profile Photo"
                  className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow hover:bg-red-600 transition cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handlePhotoUpload(file);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold text-slate-900">{data.fullName}</h2>
                  <Badge variant="outline">{data.classLabel}</Badge>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                  <span>
                    {data.isCollege ? "Enrollment No:" : "Admission No:"}{" "}
                    <strong className="font-mono text-slate-900">{data.admissionNumber}</strong>
                  </span>
                  <span>
                    Roll No: <strong className="text-slate-900">{data.rollNumber ?? "—"}</strong>
                  </span>
                  <span>
                    Blood Group: <strong className="text-red-600">{bloodGroup || "Not Set"}</strong>
                  </span>
                </div>
                {uploadingPhoto && (
                  <p className="text-xs font-medium text-blue-600">Uploading photo...</p>
                )}
              </div>
            </div>

            {/* Mini Scannable Digital ID QR */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 self-start md:self-center">
              <div className="h-16 w-16 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={data.qrImgUrl} alt="Student Verification QR" width={56} height={56} loading="lazy" decoding="async" className="h-14 w-14" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 flex items-center gap-1">
                  <QrCode className="h-3.5 w-3.5 text-red-600" /> Digital ID QR
                </p>
                <p className="text-[11px] text-slate-500">Valid for Gate &amp; Library scan</p>
                <Link href="/student/id-card" className="text-[11px] font-semibold text-red-600 hover:underline inline-block">
                  Open Full ID Card →
                </Link>
              </div>
            </div>
          </div>

          {/* Inline Edit Contact Form */}
          {editing && (
            <form onSubmit={handleSaveDetails} className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-700">
                Update Personal Contact &amp; Medical Details
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Mobile Number</label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Blood Group</label>
                  <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                    <option value="">Select Blood Group</option>
                    {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Residential Address</label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House no, Street, City"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-slate-500">
                  Note: Admission Number, Roll Number, DOB, and Class are verified by Admin Office and locked.
                </p>
                <Button type="submit" size="sm" disabled={saving}>
                  <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* 4 Live Campus Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/student/attendance" className="block">
          <Card className="hover:border-slate-300 transition">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Attendance Rate</p>
                <p className={`text-xl font-bold mt-0.5 ${data.attendanceSummary.total > 0 && data.attendanceSummary.pct < 75 ? "text-red-600" : "text-emerald-700"}`}>
                  {data.attendanceSummary.total > 0 ? `${data.attendanceSummary.pct}%` : "No Data"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.attendanceSummary.total > 0
                    ? `${data.attendanceSummary.presentOrLate}/${data.attendanceSummary.total} sessions`
                    : "Not marked yet"}
                </p>
              </div>
              <BookOpen className="h-6 w-6 text-emerald-600" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/student/fees" className="block">
          <Card className="hover:border-slate-300 transition">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Pending Fee Dues</p>
                <p className={`text-xl font-bold mt-0.5 ${data.pendingFeeAmount > 0 ? "text-red-600" : "text-emerald-700"}`}>
                  {formatCurrencyINR(data.pendingFeeAmount)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.pendingFeeAmount > 0 ? "View & pay dues →" : "All dues cleared"}
                </p>
              </div>
              <CreditCard className="h-6 w-6 text-red-600" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/student/library" className="block">
          <Card className="hover:border-slate-300 transition">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Library &amp; Certificates</p>
                <p className="text-xl font-bold text-slate-900 mt-0.5">
                  {data.issuedBooksCount} Books · {data.certificatesCount} Certs
                </p>
                <p className="text-[11px] text-slate-400">Issued records</p>
              </div>
              <Library className="h-6 w-6 text-indigo-600" />
            </CardContent>
          </Card>
        </Link>

        <Link href={data.hostelInfo ? "/student/hostel" : "/student/transport"} className="block">
          <Card className="hover:border-slate-300 transition">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Boarding / Commute</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {data.hostelInfo
                    ? `Hostel ${data.hostelInfo.blockName} #${data.hostelInfo.roomNumber}`
                    : data.transportInfo
                    ? `${data.transportInfo.routeName} (${data.transportInfo.stopName})`
                    : "Day Scholar"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.hostelInfo ? `Bed ${data.hostelInfo.bedNumber}` : data.transportInfo ? `Pickup ${data.transportInfo.pickupTime}` : "No bus / hostel"}
                </p>
              </div>
              {data.hostelInfo ? (
                <Building2 className="h-6 w-6 text-amber-600" />
              ) : (
                <Bus className="h-6 w-6 text-blue-600" />
              )}
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main Details Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Personal & Contact Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-5 w-5 text-red-600" />
              Personal &amp; Contact Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> Email</span>
              <span className="font-medium text-slate-900">{data.email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> Mobile</span>
              <span className="font-medium text-slate-900">{phone || "Not provided"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Date of Birth</span>
              <span className="font-medium text-slate-900">{data.dob ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Gender</span>
              <span className="font-medium text-slate-900">{data.gender}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Blood Group</span>
              <span className="font-semibold text-red-600">{bloodGroup || "Not set"}</span>
            </div>
            {data.maskedAadhaar && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Aadhaar (Masked)</span>
                <span className="font-mono font-medium text-slate-900">{data.maskedAadhaar}</span>
              </div>
            )}
            <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
              <span className="text-slate-500 flex items-center gap-1.5 shrink-0"><MapPin className="h-3.5 w-3.5" /> Address</span>
              <span className="font-medium text-slate-900 text-right">{address || "Not provided"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Academic & Security Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-5 w-5 text-red-600" />
              Academic &amp; Account Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">{data.isCollege ? "Program & Sem" : "Class & Section"}</span>
              <span className="font-semibold text-slate-900">{data.classLabel}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Academic Session</span>
              <span className="font-medium text-slate-900">{data.academicYear}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">{data.isCollege ? "Faculty Mentor" : "Class Teacher"}</span>
              <span className="font-medium text-slate-900">{data.classTeacherName ?? "Not assigned yet"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Admission Date</span>
              <span className="font-medium text-slate-900">{data.admissionDate ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Campus Location</span>
              <span className="font-medium text-slate-900">{data.schoolCity ?? data.schoolName}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Two-Factor Auth (2FA)
              </span>
              <div className="flex items-center gap-2">
                <Badge variant={data.twoFactorEnabled ? "success" : "outline"}>
                  {data.twoFactorEnabled ? "Enabled" : "Off"}
                </Badge>
                <Link href="/profile/security" className="text-xs font-semibold text-red-600 hover:underline">
                  Manage
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Parents & Guardians Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-5 w-5 text-red-600" />
              Parents &amp; Guardians ({data.parents.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.parents.length > 0 ? (
              data.parents.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{p.name}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">{p.relationship}</Badge>
                      {p.isPrimary && <Badge variant="success">Primary</Badge>}
                    </div>
                  </div>
                  <p className="text-slate-600">Phone: <strong>{p.phone || "Not set"}</strong></p>
                  <p className="text-slate-600">Email: <strong>{p.email || "Not set"}</strong></p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">
                No parent or guardian profile linked yet. Contact School Admin to link guardian contact details.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Quick Links & Documents Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <IdCard className="h-5 w-5 text-red-600" />
              Documents &amp; Quick Links
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2 text-xs">
            <Link href="/student/id-card" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800">
              <QrCode className="h-4 w-4 text-red-600 shrink-0" />
              Printable Smart ID Card
            </Link>
            <Link href="/student/certificates" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800">
              <FileBadge className="h-4 w-4 text-indigo-600 shrink-0" />
              Bonafide &amp; TC ({data.certificatesCount})
            </Link>
            <Link href="/student/results" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800">
              <Award className="h-4 w-4 text-emerald-600 shrink-0" />
              NEP Report Cards
            </Link>
            <Link href="/student/fees" className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50 flex items-center gap-2.5 font-semibold text-slate-800">
              <CreditCard className="h-4 w-4 text-amber-600 shrink-0" />
              Paid Fee Receipts
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
